/**
 * An operational event pipeline across two regions, and the network between its parts.
 *
 * In each region, services emit events from an outbox into a replicated, partitioned log:
 * three brokers, a leader per partition, followers copying it, an in-sync replica set and
 * a high watermark. A write is acknowledged only once every in-sync replica has it and
 * there are at least two; only an in-sync replica may become leader. A consumer group
 * applies committed records to the region's copy of the knowledge graph, committing its
 * offsets afterwards (at least once), with retries and a dead-letter queue. A mirror in
 * each region copies the other's log across the wide-area link, so both graphs converge.
 *
 * The partition-leadership and consumer-group coordinators are assumed reliable.
 */
import { Clock, ENTITIES, GraphReplica, MOVING_EDGES, divergence, type Safeguards } from './graph';
import {
	other,
	PARTITIONS,
	REGIONS,
	SLOTS,
	type EventKind,
	type LogEvent,
	type Message,
	type OpsEvent,
	type Packet,
	type Region,
	type Slot,
	type Trace
} from './model';
import { Safety } from './safety';
import { seeded } from '#lib/sims/system';
import { stillShown } from '#lib/sims/viz';

export const STEP = 20;

export const TUNING = {
	latency: 18,
	jitter: 14,
	/** Between the regions, each way. */
	wideLatency: 110,
	slowPenalty: 450,
	followEvery: 120,
	/** A follower behind for this long leaves the in-sync set. */
	replicaLag: 1500,
	minInSync: 2,
	brokerTimeout: 1200,
	produceTimeout: 1100,
	batch: 12,
	pollEvery: 160,
	applyTimeout: 900,
	/** Time to process one record. */
	work: 55,
	attempts: 3,
	retryBackoff: 300,
	commitEvery: 5,
	sessionTimeout: 1500,
	/** The service level objective: visible in its own region within this. */
	slo: 1500,
	sloTarget: 0.99,
	/** Consumers are saturated when the backlog stays above this many records ... */
	backlog: 50,
	/** ... for this many samples running. A healthy pipeline's backlog keeps returning to it. */
	backlogSamples: 10
} as const;

export type Kind = 'producer' | 'broker' | 'consumer' | 'mirror' | 'graph';
export type NodeInfo = { id: string; kind: Kind; region: Region };

const PRODUCERS: Record<Region, string[]> = {
	east: ['checkout', 'payments'],
	west: ['search', 'identity']
};
const short = (region: Region) => region[0];
export const brokersOf = (r: Region) => [1, 2, 3].map((n) => `broker-${short(r)}${n}`);
export const consumersOf = (r: Region) => [1, 2].map((n) => `consumer-${short(r)}${n}`);
export const producersOf = (r: Region) => PRODUCERS[r];
export const mirrorOf = (r: Region) => `mirror-${short(r)}`;
export const graphOf = (r: Region) => `graph-${short(r)}`;

export const NODES: readonly NodeInfo[] = REGIONS.flatMap((region): NodeInfo[] => [
	...producersOf(region).map((id): NodeInfo => ({ id, kind: 'producer', region })),
	...brokersOf(region).map((id): NodeInfo => ({ id, kind: 'broker', region })),
	...consumersOf(region).map((id): NodeInfo => ({ id, kind: 'consumer', region })),
	{ id: mirrorOf(region), kind: 'mirror', region },
	{ id: graphOf(region), kind: 'graph', region }
]);
const INFO = new Map(NODES.map((n) => [n.id, n]));
export const regionOf = (id: string) => INFO.get(id)!.region;

export type NodeStatus = { up: boolean; slow: boolean; since: number };

type Follower = {
	offset: number;
	caughtUp: number;
	/** When it last asked, and where the leader's log ended then. */
	asked?: { at: number; end: number };
};

/** One broker's copy of one partition. */
export type Replica = {
	log: { event: OpsEvent; epoch: number }[];
	ids: Set<string>;
	highWatermark: number;
	followDue: number;
	/** Leader only: how far each follower has copied, and when it was last caught up. */
	copied: Map<string, Follower>;
	/** Leader only: producers waiting for these to become committed. */
	waiting: { from: string; ids: string[]; upto: number }[];
};

export type Partition = {
	leader: string | undefined;
	epoch: number;
	inSync: Set<string>;
};

export type Broker = Map<Slot, Replica>;

type Outbox = { queue: OpsEvent[]; sent: number; due: number };

export type Producer = {
	sequence: number;
	owed: number;
	clock: Clock;
	/** One per partition, with one batch in flight, which keeps each entity in order. */
	outbox: Outbox[];
};

type Held = {
	offset: number;
	buffer: OpsEvent[];
	pollDue: number;
	uncommitted: number;
	attempts: number;
	retryAt: number;
	/** The record being processed or applied. */
	busy: { until: number; sent: number } | undefined;
};

export type Consumer = { generation: number; held: Map<Slot, Held>; turn: number };

export type Group = {
	generation: number;
	members: Set<string>;
	owners: Map<Slot, string | undefined>;
	/** Committed offsets, kept by the coordinator. */
	offsets: Map<Slot, number>;
};

type Mirror = {
	/** Per partition of the other region's local topic. */
	offsets: number[];
	flight: ({ events: OpsEvent[]; sent: number } | undefined)[];
	pollDue: number[];
};

export type Counters = {
	produced: number;
	acknowledged: number;
	applied: number;
	/** Resends refused by the broker as already in the log. */
	brokerDuplicates: number;
	/** Redeliveries ignored by the graph store. */
	sinkDuplicates: number;
	staleIgnored: number;
	rejected: number;
	redirected: number;
	deadLettered: number;
	elections: number;
};

export type Incident = { start: number; end: number | undefined; causes: string[] };
export type Sample = {
	at: number;
	produced: number;
	applied: number;
	p99: number;
	lag: number;
	diverged: number;
};

export { seeded };

export const partitionOf = (entity: string) => {
	let hash = 2166136261;
	for (let i = 0; i < entity.length; i++) hash = Math.imul(hash ^ entity.charCodeAt(i), 16777619);
	return (hash >>> 0) % PARTITIONS;
};

const WINDOW = 10_000;
const SAMPLE_EVERY = 500;
export const HISTORY = 120;
const TRACES = 4000;

const quantile = (values: number[], q: number) =>
	values.length ? values[Math.min(values.length - 1, Math.floor(q * values.length))] : 0;

export class Pipeline {
	now = 0;
	packets: Packet[] = [];
	/** Messages still being drawn, including some already delivered. */
	drawn: Packet[] = [];
	readonly events: LogEvent[] = [];
	readonly status = new Map<string, NodeStatus>(
		NODES.map((n) => [n.id, { up: true, slow: false, since: 0 }])
	);
	readonly brokers = new Map<string, Broker>();
	readonly partitions: Record<Region, Map<Slot, Partition>> = {
		east: new Map(),
		west: new Map()
	};
	readonly producers = new Map<string, Producer>();
	readonly consumers = new Map<string, Consumer>();
	readonly groups: Record<Region, Group>;
	readonly mirrors: Record<Region, Mirror>;
	readonly graphs: Record<Region, GraphReplica> = {
		east: new GraphReplica(),
		west: new GraphReplica()
	};
	readonly deadLetters: Record<Region, { event: OpsEvent; slot: Slot }[]> = {
		east: [],
		west: []
	};
	readonly safety = new Safety();
	readonly counters: Counters = {
		produced: 0,
		acknowledged: 0,
		applied: 0,
		brokerDuplicates: 0,
		sinkDuplicates: 0,
		staleIgnored: 0,
		rejected: 0,
		redirected: 0,
		deadLettered: 0,
		elections: 0
	};
	readonly traces = new Map<string, Trace>();
	readonly incidents: Incident[] = [];
	readonly history: Sample[] = [];
	/** Events a second from each service. */
	rate = 5;
	/** Chances that any message is lost, or arrives twice. */
	loss = 0;
	duplication = 0;
	/** Extra one-way delay inside a region, and between them. */
	delay = 0;
	wideDelay = 0;
	/** The regions cannot reach each other. */
	partitioned = false;
	/** The consumers can parse the new event shape. */
	fixed = false;
	/** Whether new events include ones the consumers cannot parse. */
	poisoning = 0;
	readonly safeguards: Safeguards = { idempotency: true, ordering: true };
	/** Stop making new events, to let everything drain. */
	quiet = false;

	private readonly random: () => number;
	private carry = 0;
	private sampled = 0;
	private recent: { at: number; kind: 'produced' | 'local' | 'remote'; took: number }[] = [];
	private healthySince = 0;

	constructor(seed = 1) {
		this.random = seeded(seed);
		for (const region of REGIONS) {
			const brokers = brokersOf(region);
			SLOTS.forEach((slot, i) => {
				this.partitions[region].set(slot, {
					leader: brokers[i % brokers.length],
					epoch: 1,
					inSync: new Set(brokers)
				});
			});
			for (const id of brokers) this.brokers.set(id, this.freshBroker());
			for (const id of producersOf(region)) {
				this.producers.set(id, {
					sequence: 0,
					owed: 0,
					clock: new Clock(id),
					outbox: Array.from({ length: PARTITIONS }, () => ({
						queue: [],
						sent: 0,
						due: 0
					}))
				});
			}
			for (const id of consumersOf(region)) this.consumers.set(id, this.freshConsumer());
		}
		const group = (): Group => ({
			generation: 0,
			members: new Set(),
			owners: new Map(),
			offsets: new Map(SLOTS.map((s) => [s, 0]))
		});
		this.groups = { east: group(), west: group() };
		const mirror = (): Mirror => ({
			offsets: Array<number>(PARTITIONS).fill(0),
			flight: Array(PARTITIONS).fill(undefined),
			pollDue: Array<number>(PARTITIONS).fill(0)
		});
		this.mirrors = { east: mirror(), west: mirror() };
	}

	private freshReplica = (): Replica => ({
		log: [],
		ids: new Set(),
		highWatermark: 0,
		followDue: 0,
		copied: new Map(),
		waiting: []
	});
	private freshBroker = (): Broker => new Map(SLOTS.map((s) => [s, this.freshReplica()]));
	private freshConsumer = (): Consumer => ({ generation: 0, held: new Map(), turn: 0 });

	log = (kind: EventKind, text: string) => {
		this.events.push({ at: this.now, kind, text });
		if (this.events.length > 200) this.events.shift();
	};

	isUp = (id: string) => this.status.get(id)!.up;

	reachable = (a: string, b: string) => !this.partitioned || regionOf(a) === regionOf(b);

	private send = (from: string, to: string, message: Message) => {
		if (!this.isUp(from)) return;
		const wide = regionOf(from) !== regionOf(to);
		const slow = [from, to].filter((id) => this.status.get(id)!.slow).length;
		const base = wide ? TUNING.wideLatency + this.wideDelay : TUNING.latency + this.delay;
		const copies = this.random() < this.duplication ? 2 : 1;
		for (let n = 0; n < copies; n++) {
			const packet: Packet = {
				from,
				to,
				message,
				sent: this.now,
				arrives:
					this.now + base + this.random() * TUNING.jitter + slow * TUNING.slowPenalty,
				lost: !this.reachable(from, to) || this.random() < this.loss
			};
			this.packets.push(packet);
			this.drawn.push(packet);
		}
	};

	// ── faults ──────────────────────────────────────────────────────────────────

	kill = (id: string) => {
		const status = this.status.get(id);
		if (!status?.up || INFO.get(id)!.kind === 'graph') return false;
		status.up = false;
		status.since = this.now;
		this.log('fault', `${id} crashed`);
		return true;
	};

	restart = (id: string) => {
		const status = this.status.get(id);
		if (!status || status.up) return false;
		status.up = true;
		status.since = this.now;
		const broker = this.brokers.get(id);
		if (broker) {
			// its logs are on disk; what it knew as a leader is not
			for (const replica of broker.values()) {
				replica.copied.clear();
				replica.waiting = [];
				replica.followDue = this.now;
			}
		}
		if (this.consumers.has(id)) this.consumers.set(id, this.freshConsumer());
		if (INFO.get(id)!.kind === 'mirror') this.mirrors[regionOf(id)].flight.fill(undefined);
		this.log(
			'recovery',
			broker
				? `${id} is back with its logs; it must catch up before it counts as in sync`
				: `${id} is back`
		);
		return true;
	};

	restartConsumer = (id: string) => {
		if (!this.consumers.has(id)) return false;
		this.kill(id);
		return this.restart(id);
	};

	setSlow = (id: string, slow: boolean) => {
		const status = this.status.get(id);
		if (!status || status.slow === slow) return false;
		status.slow = slow;
		this.log(slow ? 'fault' : 'recovery', slow ? `${id} turns slow` : `${id} is fast again`);
		return true;
	};

	partition = (on: boolean) => {
		if (this.partitioned === on) return false;
		this.partitioned = on;
		this.log(
			on ? 'fault' : 'recovery',
			on
				? 'the link between regions is cut: both keep accepting writes'
				: 'the link between regions is restored: the mirrors catch up'
		);
		return true;
	};

	setSafeguard = (name: keyof Safeguards, on: boolean) => {
		if (this.safeguards[name] === on) return;
		this.safeguards[name] = on;
		this.log(on ? 'recovery' : 'fault', `${name} protection turned ${on ? 'on' : 'OFF'}`);
	};

	/** Deploy consumers that can parse everything, and put dead letters back to work. */
	replay = () => {
		this.fixed = true;
		let count = 0;
		for (const region of REGIONS) {
			for (const { event } of this.deadLetters[region].splice(0)) {
				count++;
				this.applyTo(region, event);
			}
		}
		this.log('recovery', `consumers fixed; replayed ${count} dead-lettered event(s)`);
		return count;
	};

	repair = () => {
		this.partition(false);
		this.loss = 0;
		this.duplication = 0;
		this.delay = 0;
		this.wideDelay = 0;
		this.rate = 5;
		this.poisoning = 0;
		this.quiet = false;
		this.setSafeguard('idempotency', true);
		this.setSafeguard('ordering', true);
		for (const { id } of NODES) {
			this.setSlow(id, false);
			this.restart(id);
		}
		if (REGIONS.some((r) => this.deadLetters[r].length)) this.replay();
	};

	// ── time ────────────────────────────────────────────────────────────────────

	run = (ms: number) => {
		this.carry += ms;
		while (this.carry >= STEP) {
			this.carry -= STEP;
			this.step();
		}
	};

	private step = () => {
		this.now += STEP;
		this.drawn = this.drawn.filter((p) => stillShown(p, this.now));
		const due = this.packets.filter((p) => p.arrives <= this.now);
		if (due.length) {
			this.packets = this.packets.filter((p) => p.arrives > this.now);
			due.sort((a, b) => a.arrives - b.arrives);
			for (const p of due) {
				if (!p.lost && this.isUp(p.to) && this.reachable(p.from, p.to)) this.deliver(p);
			}
		}
		for (const region of REGIONS) {
			this.tickController(region);
			this.tickProducers(region);
			this.tickBrokers(region);
			this.tickGroup(region);
			this.tickConsumers(region);
			this.tickMirror(region);
		}
		if (this.now - this.sampled >= SAMPLE_EVERY) this.observe();
	};

	private deliver = ({ from, to, message }: Packet) => {
		const kind = INFO.get(to)!.kind;
		if (kind === 'broker') this.onBroker(to, from, message);
		else if (kind === 'producer') this.onProducer(to, message);
		else if (kind === 'consumer') this.onConsumer(to, message);
		else if (kind === 'mirror') this.onMirror(regionOf(to), message);
		else if (message.type === 'apply') {
			this.applyTo(regionOf(to), message.event);
			this.send(to, from, { type: 'applied', slot: message.slot, id: message.event.id });
		}
	};

	// ── producers ───────────────────────────────────────────────────────────────

	private makeEvent = (id: string, region: Region, producer: Producer): OpsEvent => {
		const entity = ENTITIES[Math.floor(this.random() * ENTITIES.length)];
		const roll = this.random();
		const moving = MOVING_EDGES.filter(([from]) => from === entity);
		const op: OpsEvent['op'] =
			roll < 0.45
				? { kind: 'alert' }
				: roll < 0.85 || !moving.length
					? {
							kind: 'status',
							value: (
								[
									'healthy',
									'healthy',
									'healthy',
									'healthy',
									'healthy',
									'healthy',
									'degraded',
									'down'
								] as const
							)[Math.floor(this.random() * 8)]
						}
					: {
							kind: 'depends',
							on: moving[Math.floor(this.random() * moving.length)][1],
							present: this.random() < 0.55
						};
		return {
			id: `${id}#${++producer.sequence}`,
			producer: id,
			origin: region,
			entity,
			op,
			stamp: producer.clock.tick(this.now),
			born: this.now,
			poison: this.random() < this.poisoning
		};
	};

	private tickProducers = (region: Region) => {
		for (const id of producersOf(region)) {
			if (!this.isUp(id)) continue;
			const producer = this.producers.get(id)!;
			if (!this.quiet) producer.owed += (this.rate * STEP) / 1000;
			for (; producer.owed >= 1; producer.owed--) {
				const event = this.makeEvent(id, region, producer);
				producer.outbox[partitionOf(event.entity)].queue.push(event);
				this.counters.produced++;
				this.recent.push({ at: this.now, kind: 'produced', took: 0 });
				this.traces.set(event.id, {
					id: event.id,
					origin: region,
					entity: event.entity,
					born: this.now,
					applied: {}
				});
				if (this.traces.size > TRACES) this.traces.delete(this.traces.keys().next().value!);
			}
			producer.outbox.forEach((box, p) => {
				if (!box.queue.length || this.now < box.due) return;
				const slot = `local-${p}`;
				const leader = this.partitions[region].get(slot)!.leader;
				box.due = this.now + TUNING.produceTimeout;
				if (!leader) return;
				// a resend carries the same events, with the same ids
				box.sent = box.sent || Math.min(TUNING.batch, box.queue.length);
				this.send(id, leader, {
					type: 'produce',
					slot,
					batch: box.queue.slice(0, box.sent)
				});
			});
		}
	};

	private onProducer = (id: string, message: Message) => {
		if (message.type !== 'produced') return;
		const box = this.producers.get(id)!.outbox[Number(message.slot.split('-')[1])];
		if (message.error) {
			if (message.error === 'not-leader') this.counters.redirected++;
			else this.counters.rejected++;
			box.due = this.now + 350;
			return;
		}
		// only an acknowledgement of what is at the head of the queue means anything
		if (box.queue[0]?.id !== message.ids[0]) return;
		this.counters.acknowledged += message.ids.length;
		box.queue.splice(0, message.ids.length);
		box.sent = 0;
		box.due = this.now;
	};

	// ── brokers ─────────────────────────────────────────────────────────────────

	private lastEpoch = (replica: Replica) => replica.log.at(-1)?.epoch ?? 0;

	private append = (replica: Replica, event: OpsEvent, epoch: number) => {
		replica.log.push({ event, epoch });
		replica.ids.add(event.id);
	};

	private truncate = (replica: Replica, length: number) => {
		for (const { event } of replica.log.splice(length)) replica.ids.delete(event.id);
		// a duplicate further down the log keeps its id known
		for (const { event } of replica.log) replica.ids.add(event.id);
		replica.highWatermark = Math.min(replica.highWatermark, length);
	};

	private onBroker = (id: string, from: string, message: Message) => {
		if (
			message.type !== 'produce' &&
			message.type !== 'follow' &&
			message.type !== 'poll' &&
			message.type !== 'copy'
		)
			return;
		const region = regionOf(id);
		const partition = this.partitions[region].get(message.slot)!;
		const replica = this.brokers.get(id)!.get(message.slot)!;
		const leading = partition.leader === id;

		if (message.type === 'copy') {
			// a late or repeated copy must not touch a log that has moved on
			if (leading || from !== partition.leader || message.epoch !== partition.epoch) return;
			if (message.offset !== replica.log.length) return;
			if (message.truncate !== undefined) {
				this.truncate(replica, message.truncate);
				replica.followDue = this.now;
				return;
			}
			for (const { event, epoch } of message.records) this.append(replica, event, epoch);
			replica.highWatermark = Math.min(message.highWatermark, replica.log.length);
			return;
		}
		if (!leading) {
			if (message.type === 'produce')
				this.send(id, from, {
					type: 'produced',
					slot: message.slot,
					ids: [],
					error: 'not-leader'
				});
			return;
		}
		if (message.type === 'poll') {
			// readers only ever see what is committed
			const events = replica.log
				.slice(
					message.offset,
					Math.min(replica.highWatermark, message.offset + TUNING.batch)
				)
				.map((r) => r.event);
			if (events.length)
				this.send(id, from, {
					type: 'records',
					slot: message.slot,
					offset: message.offset,
					events
				});
			return;
		}
		if (message.type === 'follow') {
			const { offset, lastEpoch } = message;
			// the consistency check: their log must be a prefix of mine
			if (
				offset > replica.log.length ||
				(offset > 0 && replica.log[offset - 1].epoch !== lastEpoch)
			) {
				this.send(id, from, {
					type: 'copy',
					slot: message.slot,
					epoch: partition.epoch,
					offset,
					records: [],
					highWatermark: 0,
					truncate: Math.max(0, Math.min(offset - 1, replica.log.length))
				});
				return;
			}
			const state = replica.copied.get(from) ?? { offset: 0, caughtUp: -Infinity };
			state.offset = offset;
			// Under load the end keeps moving, so "caught up" also means having reached where
			// it was at the previous fetch: that follower is no further behind than one round.
			if (offset >= replica.log.length) state.caughtUp = this.now;
			else if (state.asked && offset >= state.asked.end)
				state.caughtUp = Math.max(state.caughtUp, state.asked.at);
			state.asked = { at: this.now, end: replica.log.length };
			replica.copied.set(from, state);
			this.advance(region, message.slot);
			this.send(id, from, {
				type: 'copy',
				slot: message.slot,
				epoch: partition.epoch,
				offset,
				records: replica.log.slice(offset, offset + 40),
				highWatermark: replica.highWatermark
			});
			return;
		}
		// produce
		if (partition.inSync.size < TUNING.minInSync) {
			this.send(id, from, {
				type: 'produced',
				slot: message.slot,
				ids: [],
				error: 'too-few-replicas'
			});
			return;
		}
		let upto = 0;
		for (const event of message.batch) {
			if (this.safeguards.idempotency && replica.ids.has(event.id)) {
				this.counters.brokerDuplicates++;
				upto = Math.max(upto, replica.log.findIndex((r) => r.event.id === event.id) + 1);
				continue;
			}
			this.append(replica, event, partition.epoch);
			upto = replica.log.length;
		}
		replica.waiting.push({ from, ids: message.batch.map((e) => e.id), upto });
		this.advance(region, message.slot);
	};

	/** Move the high watermark, and answer whoever was waiting for it. */
	private advance = (region: Region, slot: Slot) => {
		const partition = this.partitions[region].get(slot)!;
		const leader = partition.leader;
		if (!leader || !this.isUp(leader)) return;
		const replica = this.brokers.get(leader)!.get(slot)!;
		if (partition.inSync.size < TUNING.minInSync) return;
		const held = [...partition.inSync].map((b) =>
			b === leader ? replica.log.length : (replica.copied.get(b)?.offset ?? 0)
		);
		const mark = Math.min(...held);
		if (mark > replica.highWatermark) {
			for (let i = replica.highWatermark; i < mark; i++) {
				const trace = this.traces.get(replica.log[i].event.id);
				if (!trace) continue;
				if (slot.startsWith('local')) trace.committed ??= this.now;
				else trace.mirrored ??= this.now;
			}
			replica.highWatermark = mark;
		}
		replica.waiting = replica.waiting.filter((w) => {
			if (w.upto > replica.highWatermark) return true;
			this.safety.acknowledged(region, slot, w.ids);
			this.send(leader, w.from, { type: 'produced', slot, ids: w.ids });
			return false;
		});
	};

	private tickBrokers = (region: Region) => {
		for (const id of brokersOf(region)) {
			if (!this.isUp(id)) continue;
			for (const [slot, replica] of this.brokers.get(id)!) {
				const partition = this.partitions[region].get(slot)!;
				if (partition.leader === id || !partition.leader || this.now < replica.followDue)
					continue;
				replica.followDue = this.now + TUNING.followEvery;
				this.send(id, partition.leader, {
					type: 'follow',
					slot,
					offset: replica.log.length,
					lastEpoch: this.lastEpoch(replica)
				});
			}
		}
	};

	/** Who leads each partition, and who counts as in sync. */
	private tickController = (region: Region) => {
		const gone = (id: string) =>
			!this.isUp(id) && this.now - this.status.get(id)!.since > TUNING.brokerTimeout;
		for (const [slot, partition] of this.partitions[region]) {
			const leader = partition.leader;
			if (leader && !gone(leader)) {
				// nobody can be behind a leader that has stopped: wait until it is declared dead
				if (!this.isUp(leader)) continue;
				const replica = this.brokers.get(leader)!.get(slot)!;
				for (const id of brokersOf(region)) {
					if (id === leader) continue;
					const state = replica.copied.get(id);
					const current =
						!!state &&
						this.now - state.caughtUp < TUNING.replicaLag &&
						!gone(id) &&
						this.isUp(id);
					if (partition.inSync.has(id) && !current) {
						// a new leader gives followers time to find it before judging them
						if (state ? this.now - state.caughtUp >= TUNING.replicaLag : gone(id)) {
							partition.inSync.delete(id);
							this.log(
								'broker',
								`${region} ${slot}: ${id} leaves the in-sync replicas`
							);
						}
					} else if (
						!partition.inSync.has(id) &&
						current &&
						state!.offset >= replica.highWatermark
					) {
						partition.inSync.add(id);
						this.log(
							'recovery',
							`${region} ${slot}: ${id} has caught up and is in sync`
						);
					}
				}
				this.advance(region, slot);
				continue;
			}
			// the leader is gone, or there is none: only an in-sync replica may take over
			if (leader && partition.inSync.size > 1) partition.inSync.delete(leader);
			const next = [...partition.inSync].find((b) => this.isUp(b));
			if (!next) {
				if (leader) {
					this.log(
						'broker',
						`${region} ${slot} is offline: no in-sync replica is up, and none other may lead`
					);
					partition.leader = undefined;
				}
				continue;
			}
			partition.leader = next;
			partition.epoch++;
			this.counters.elections++;
			const replica = this.brokers.get(next)!.get(slot)!;
			replica.copied.clear();
			replica.waiting = [];
			for (const id of partition.inSync) {
				if (id !== next) replica.copied.set(id, { offset: 0, caughtUp: this.now });
			}
			this.safety.elected(region, slot, replica);
			this.log('broker', `${region} ${slot}: ${next} leads, epoch ${partition.epoch}`);
		}
	};

	// ── consumers ───────────────────────────────────────────────────────────────

	private tickGroup = (region: Region) => {
		const group = this.groups[region];
		const alive = consumersOf(region).filter(
			(id) => this.isUp(id) || this.now - this.status.get(id)!.since <= TUNING.sessionTimeout
		);
		const same =
			alive.length === group.members.size && alive.every((m) => group.members.has(m));
		if (same) return;
		const left = [...group.members].filter((m) => !alive.includes(m));
		const joined = alive.filter((m) => !group.members.has(m));
		group.members = new Set(alive);
		group.generation++;
		// cooperative and sticky: only what must move, moves
		const share = Math.ceil(SLOTS.length / Math.max(1, alive.length));
		const count = new Map(alive.map((m) => [m, 0]));
		const keep = SLOTS.map((slot) => {
			const owner = group.owners.get(slot);
			if (!owner || !count.has(owner) || count.get(owner)! >= share) return undefined;
			count.set(owner, count.get(owner)! + 1);
			return owner;
		});
		SLOTS.forEach((slot, i) => {
			let owner = keep[i];
			if (!owner && alive.length) {
				owner = alive.reduce((a, b) => (count.get(b)! < count.get(a)! ? b : a));
				count.set(owner, count.get(owner)! + 1);
			}
			group.owners.set(slot, owner);
		});
		this.log(
			'group',
			`${region} rebalance, generation ${group.generation}: ${[
				left.length ? `${left.join(', ')} gone` : '',
				joined.length ? `${joined.join(', ')} joined` : ''
			]
				.filter(Boolean)
				.join('; ')}`
		);
	};

	private tickConsumers = (region: Region) => {
		const group = this.groups[region];
		for (const id of consumersOf(region)) {
			if (!this.isUp(id) || !group.members.has(id)) continue;
			const consumer = this.consumers.get(id)!;
			if (consumer.generation !== group.generation) {
				consumer.generation = group.generation;
				for (const slot of [...consumer.held.keys()]) {
					if (group.owners.get(slot) !== id) consumer.held.delete(slot);
				}
			}
			for (const slot of SLOTS) {
				if (group.owners.get(slot) !== id || consumer.held.has(slot)) continue;
				// start from the committed offset: whatever came after it is delivered again
				consumer.held.set(slot, {
					offset: group.offsets.get(slot)!,
					buffer: [],
					pollDue: 0,
					uncommitted: 0,
					attempts: 0,
					retryAt: 0,
					busy: undefined
				});
			}
			for (const [slot, held] of consumer.held) this.consume(region, id, slot, held);
		}
	};

	private consume = (region: Region, id: string, slot: Slot, held: Held) => {
		if (!held.buffer.length) {
			if (this.now < held.pollDue) return;
			held.pollDue = this.now + TUNING.pollEvery;
			const leader = this.partitions[region].get(slot)!.leader;
			if (leader) this.send(id, leader, { type: 'poll', slot, offset: held.offset });
			return;
		}
		const event = held.buffer[0];
		if (held.busy) {
			if (this.now < held.busy.until) return;
			if (held.busy.sent && this.now - held.busy.sent < TUNING.applyTimeout) return;
			if (event.poison && !this.fixed) {
				held.busy = undefined;
				if (++held.attempts < TUNING.attempts) {
					held.retryAt = this.now + TUNING.retryBackoff * 2 ** (held.attempts - 1);
					return;
				}
				// set it aside so it cannot hold up everything behind it
				this.deadLetters[region].push({ event, slot });
				this.counters.deadLettered++;
				this.log(
					'data',
					`${region}: ${event.id} fails ${held.attempts} times: dead-lettered`
				);
				this.finish(region, id, slot, held);
				return;
			}
			held.busy.sent = this.now;
			this.send(id, graphOf(region), { type: 'apply', slot, event });
			return;
		}
		if (this.now < held.retryAt) return;
		if (slot.startsWith('local')) {
			const trace = this.traces.get(event.id);
			if (trace) trace.consumed ??= this.now;
		}
		const slow = this.status.get(id)!.slow ? 8 : 1;
		held.busy = { until: this.now + TUNING.work * slow, sent: 0 };
	};

	/** Done with the record at the head: move on, and commit every few. */
	private finish = (region: Region, id: string, slot: Slot, held: Held) => {
		held.buffer.shift();
		held.busy = undefined;
		held.attempts = 0;
		held.offset++;
		if (++held.uncommitted < TUNING.commitEvery && held.buffer.length) return;
		held.uncommitted = 0;
		const group = this.groups[region];
		// fenced: only the current owner may move the offset
		if (group.owners.get(slot) === id) group.offsets.set(slot, held.offset);
	};

	private onConsumer = (id: string, message: Message) => {
		const consumer = this.consumers.get(id)!;
		if (message.type !== 'records' && message.type !== 'applied') return;
		const held = consumer.held.get(message.slot);
		if (!held) return;
		if (message.type === 'records') {
			if (!held.buffer.length && message.offset === held.offset)
				held.buffer = [...message.events];
		} else if (held.busy?.sent && held.buffer[0]?.id === message.id) {
			this.finish(regionOf(id), id, message.slot, held);
		}
	};

	private applyTo = (region: Region, event: OpsEvent) => {
		const graph = this.graphs[region];
		const result = graph.apply(event, this.safeguards);
		if (result === 'duplicate') {
			this.counters.sinkDuplicates++;
			return;
		}
		if (result === 'stale') this.counters.staleIgnored++;
		this.safety.applied(region, event, graph);
		const trace = this.traces.get(event.id);
		if (!trace || trace.applied[region] !== undefined) return;
		trace.applied[region] = this.now;
		this.counters.applied++;
		this.recent.push({
			at: this.now,
			kind: region === event.origin ? 'local' : 'remote',
			took: this.now - event.born
		});
	};

	// ── cross-region mirroring ──────────────────────────────────────────────────

	private tickMirror = (region: Region) => {
		const id = mirrorOf(region);
		if (!this.isUp(id)) return;
		const source = other(region);
		const mirror = this.mirrors[region];
		for (let p = 0; p < PARTITIONS; p++) {
			const flight = mirror.flight[p];
			if (flight) {
				// write what was read into this region's log, and repeat until acknowledged
				if (this.now - flight.sent < TUNING.produceTimeout) continue;
				const leader = this.partitions[region].get(`remote-${p}`)!.leader;
				flight.sent = this.now;
				if (leader)
					this.send(id, leader, {
						type: 'produce',
						slot: `remote-${p}`,
						batch: flight.events
					});
				continue;
			}
			if (this.now < mirror.pollDue[p]) continue;
			mirror.pollDue[p] = this.now + 450;
			const leader = this.partitions[source].get(`local-${p}`)!.leader;
			if (leader)
				this.send(id, leader, {
					type: 'poll',
					slot: `local-${p}`,
					offset: mirror.offsets[p]
				});
		}
	};

	private onMirror = (region: Region, message: Message) => {
		const mirror = this.mirrors[region];
		if (message.type === 'records') {
			const p = Number(message.slot.split('-')[1]);
			if (mirror.flight[p] || message.offset !== mirror.offsets[p]) return;
			mirror.flight[p] = { events: message.events, sent: -Infinity };
		} else if (message.type === 'produced') {
			const p = Number(message.slot.split('-')[1]);
			const flight = mirror.flight[p];
			if (!flight || flight.events[0]?.id !== message.ids[0]) return;
			if (message.error) return;
			// the source offset moves only once the copy is safely committed here
			mirror.offsets[p] += flight.events.length;
			mirror.flight[p] = undefined;
			mirror.pollDue[p] = this.now;
		}
	};

	// ── recovery from the log ───────────────────────────────────────────────────

	/**
	 * The graphs are only views of the log. Throw both away and build them again from the
	 * committed records, with every safeguard on: the way back from corrupted state.
	 */
	rebuild = () => {
		if (this.offline) return false;
		let read = 0;
		this.safety.forgetGraphs();
		for (const region of REGIONS) {
			const graph = new GraphReplica();
			for (const slot of SLOTS) {
				const leader = this.partitions[region].get(slot)!.leader!;
				const replica = this.brokers.get(leader)!.get(slot)!;
				for (const { event } of replica.log.slice(0, replica.highWatermark)) {
					read++;
					if (event.poison && !this.fixed) continue;
					graph.apply(event, { idempotency: true, ordering: true });
				}
			}
			this.graphs[region] = graph;
		}
		this.log('recovery', `rebuilt both graphs by replaying ${read} committed records`);
		return true;
	};

	// ── observability ───────────────────────────────────────────────────────────

	committedEnd = (region: Region, slot: Slot) => {
		const leader = this.partitions[region].get(slot)!.leader;
		return leader ? this.brokers.get(leader)!.get(slot)!.highWatermark : 0;
	};

	lag = (region: Region) =>
		SLOTS.reduce(
			(n, slot) =>
				n +
				Math.max(
					0,
					this.committedEnd(region, slot) - this.groups[region].offsets.get(slot)!
				),
			0
		);

	/** How far the copy into `region` trails the other region's log. */
	mirrorLag = (region: Region) =>
		this.mirrors[region].offsets.reduce(
			(n, offset, p) =>
				n + Math.max(0, this.committedEnd(other(region), `local-${p}`) - offset),
			0
		);

	get outbox() {
		return [...this.producers.values()].reduce(
			(n, p) => n + p.outbox.reduce((m, box) => m + box.queue.length, 0),
			0
		);
	}

	get underReplicated() {
		return REGIONS.reduce(
			(n, r) => n + [...this.partitions[r].values()].filter((p) => p.inSync.size < 3).length,
			0
		);
	}

	get offline() {
		return REGIONS.reduce(
			(n, r) => n + [...this.partitions[r].values()].filter((p) => !p.leader).length,
			0
		);
	}

	/** Recent events that have reached one region's graph and not yet the other's. */
	get inTransit() {
		let count = 0;
		for (const { applied } of this.traces.values()) {
			if ((applied.east === undefined) !== (applied.west === undefined)) count++;
		}
		return count;
	}

	get diverged() {
		return divergence(this.graphs.east, this.graphs.west);
	}

	private get settledLogs() {
		return REGIONS.every((r) =>
			[...this.partitions[r]].every(([slot, { leader }]) => {
				const replica = leader ? this.brokers.get(leader)!.get(slot)! : undefined;
				return !!replica && replica.highWatermark === replica.log.length;
			})
		);
	}

	/** Nothing is on its way anywhere: the moment the replicas must agree. */
	get drained() {
		return (
			!this.outbox &&
			!this.offline &&
			// a new leader has not yet relearned what is committed: that is not caught up
			this.settledLogs &&
			REGIONS.every(
				(r) => !this.lag(r) && !this.mirrorLag(r) && !this.deadLetters[r].length
			) &&
			[...this.consumers.values()].every((c) =>
				[...c.held.values()].every((h) => !h.buffer.length)
			)
		);
	}

	/** The share of events from the last while that were visible at home in time. */
	get sli() {
		let due = 0;
		let met = 0;
		for (const trace of this.traces.values()) {
			if (trace.born < this.now - WINDOW - TUNING.slo || trace.born > this.now - TUNING.slo)
				continue;
			due++;
			const at = trace.applied[trace.origin];
			if (at !== undefined && at - trace.born <= TUNING.slo) met++;
		}
		return due ? met / due : 1;
	}

	get metrics() {
		const recent = this.recent.filter((r) => r.at > this.now - WINDOW);
		const times = (kind: string) =>
			recent
				.filter((r) => r.kind === kind)
				.map((r) => r.took)
				.sort((a, b) => a - b);
		const local = times('local');
		const remote = times('remote');
		const seconds = Math.max(1, Math.min(WINDOW, this.now) / 1000);
		const sli = this.sli;
		return {
			produced: recent.filter((r) => r.kind === 'produced').length / seconds,
			applied: (local.length + remote.length) / seconds,
			local: {
				p50: quantile(local, 0.5),
				p95: quantile(local, 0.95),
				p99: quantile(local, 0.99)
			},
			remote: {
				p50: quantile(remote, 0.5),
				p95: quantile(remote, 0.95),
				p99: quantile(remote, 0.99)
			},
			sli,
			/** How fast the error budget is being spent: 1 = exactly on budget. */
			burn: (1 - sli) / (1 - TUNING.sloTarget)
		};
	}

	/** Records have been arriving faster than they can be applied for a while. */
	get saturated() {
		const recent = this.history.slice(-TUNING.backlogSamples);
		return (
			recent.length === TUNING.backlogSamples && recent.every((s) => s.lag > TUNING.backlog)
		);
	}

	/** What is wrong right now, as an operator would put it. */
	symptoms = () => {
		const out: string[] = [];
		if (this.offline) out.push('partitions offline');
		if (this.saturated) out.push('consumers saturated');
		if (this.underReplicated) out.push('under-replicated');
		if (this.sli < 0.97) out.push('latency SLO breached');
		if (REGIONS.some((r) => this.mirrorLag(r) > 14)) out.push('regions falling behind');
		if (REGIONS.some((r) => this.deadLetters[r].length)) out.push('dead letters waiting');
		return out;
	};

	private observe = () => {
		this.sampled = this.now;
		this.recent = this.recent.filter((r) => r.at > this.now - WINDOW);
		const since = this.recent.filter((r) => r.at > this.now - SAMPLE_EVERY);
		const rate = 1000 / SAMPLE_EVERY;
		this.history.push({
			at: this.now,
			produced: since.filter((r) => r.kind === 'produced').length * rate,
			applied: since.filter((r) => r.kind !== 'produced').length * rate,
			p99: this.metrics.local.p99,
			lag: REGIONS.reduce((n, r) => n + this.lag(r), 0),
			diverged: this.diverged.length
		});
		if (this.history.length > HISTORY) this.history.shift();

		// incidents: opened on a symptom, closed once healthy for a while, and timed
		const symptoms = this.symptoms();
		const open = this.incidents.at(-1)?.end === undefined ? this.incidents.at(-1) : undefined;
		if (symptoms.length) {
			this.healthySince = 0;
			if (open) open.causes = [...new Set([...open.causes, ...symptoms])];
			else this.incidents.push({ start: this.now, end: undefined, causes: symptoms });
		} else if (open) {
			this.healthySince ||= this.now;
			if (this.now - this.healthySince >= 2000) {
				open.end = this.healthySince;
				this.log(
					'recovery',
					`recovered after ${((open.end - open.start) / 1000).toFixed(1)}s (${open.causes.join(', ')})`
				);
			}
		}
		if (this.drained) {
			this.safety.drained(this);
		}
	};
}
