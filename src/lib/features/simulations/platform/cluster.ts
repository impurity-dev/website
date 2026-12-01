/**
 * The whole orchestrator and the network between its parts.
 *
 * Every change to the cluster is a command committed through Raft by the state store.
 * Control-plane hosts watch the store and act on their own, possibly stale, copy: one at a
 * time holds each lease and runs the scheduler or the controllers, and every command it
 * sends is fenced by that lease's epoch. Agents run instances and report in. The ingress
 * learns which instances are ready and balances traffic over them. Nothing in the data
 * plane needs the control plane to keep running what it already runs.
 */
import { Agent, AGENT } from './agent';
import {
	autoscale,
	drain,
	nodeLifecycle,
	rollout,
	schedule,
	type LoopContext
} from './controllers';
import { RaftNode } from './raft';
import { Safety } from './safety';
import { stillShown } from '$lib/features/simulations/viz';
import {
	apply,
	floorOf,
	initialState,
	LEASE_TTL,
	NODE_CPU,
	cpuUsed,
	readyOf,
	type ClusterState,
	type Command,
	type LeaseName,
	type Result
} from './state';
import type { Context, EventKind, LogEvent, Message, NodeId, Packet, Tier } from './types';

export const STEP = 20;

export const TUNING = {
	/** One-way network delay, plus up to `jitter`. */
	latency: 28,
	jitter: 22,
	/** Extra delay on every message to or from a slow machine. */
	slowPenalty: 500,
	watchEvery: 200,
	leaseEvery: 800,
	loopEvery: 500,
	endpointsEvery: 400,
	/** An unchanged machine is still recorded this often, to show it is alive. */
	beatEvery: 1500,
	/** Requests a second one instance can carry before it turns them away. */
	capacity: 11
} as const;

export type NodeInfo = { id: NodeId; tier: Tier };

export const NODES: readonly NodeInfo[] = [
	{ id: 'ingress', tier: 'ingress' },
	...[1, 2, 3].map((n): NodeInfo => ({ id: `store-${n}`, tier: 'store' })),
	...[1, 2].map((n): NodeInfo => ({ id: `cp-${n}`, tier: 'control' })),
	...[1, 2, 3, 4, 5].map((n): NodeInfo => ({ id: `node-${n}`, tier: 'node' }))
];

const ids = (tier: Tier) => NODES.filter((n) => n.tier === tier).map((n) => n.id);
export const STORES = ids('store');
export const CONTROLS = ids('control');
export const MACHINES = ids('node');

export type NodeStatus = { up: boolean; slow: boolean; cut: boolean };

/** One control-plane host: its copy of the state, and the leases it believes it holds. */
export type Host = {
	state: ClusterState;
	watchDue: number;
	leaseDue: number;
	loopDue: number;
	/** When it last heard from the store: a stale host stops acting. */
	heard: number;
	/** Since when it has held each lease, by its own reckoning. */
	holding: Partial<Record<LeaseName, number>>;
	scaleLow: Map<string, number>;
	sentBeats: Map<string, { at: number; what: string }>;
};

type Endpoints = Record<string, { name: string; node: string }[]>;

export type Counters = {
	served: number;
	failed: number;
	committed: number;
	conflicts: number;
	/** Commands refused for coming from a lease holder that had been replaced. */
	fenced: number;
	elections: number;
	restarts: number;
};

export type Sample = { at: number; ok: number; failed: number; ready: number; pending: number };

/** Deterministic and quick (mulberry32). */
export const seeded = (seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const WINDOW = 10_000;
const SAMPLE_EVERY = 500;
export const HISTORY = 120;
const LEASES: readonly LeaseName[] = ['scheduler', 'controllers'];

export class Cluster {
	now = 0;
	packets: Packet[] = [];
	/** Messages still being drawn, including some already delivered. */
	drawn: Packet[] = [];
	readonly events: LogEvent[] = [];
	readonly status = new Map<NodeId, NodeStatus>(
		NODES.map((n) => [n.id, { up: true, slow: false, cut: false }])
	);
	readonly raft = new Map<NodeId, RaftNode>();
	readonly safety = new Safety();
	readonly counters: Counters = {
		served: 0,
		failed: 0,
		committed: 0,
		conflicts: 0,
		fenced: 0,
		elections: 0,
		restarts: 0
	};
	readonly history: Sample[] = [];
	/** The state as committed: what is actually true. */
	readonly truth = initialState(MACHINES);
	readonly hosts = new Map<NodeId, Host>();
	readonly agents = new Map<NodeId, Agent>(MACHINES.map((id) => [id, new Agent()]));
	/** Requests a second arriving for each app that serves traffic. */
	readonly load: Record<string, number> = { web: 24, api: 16 };
	/** Versions that crash on start, as `app/version`. */
	readonly broken = new Set<string>();
	/** Chance any message is lost. */
	loss = 0;
	/** Multiplies network delay. */
	lag = 1;

	ingress: { revision: number; due: number; turn: number; endpoints: Endpoints } = {
		revision: 0,
		due: 0,
		turn: 0,
		endpoints: {}
	};

	/** Every command ever proposed, by the id the log holds. */
	private readonly commands = new Map<string, Command>();
	private readonly random: () => number;
	private readonly context: Context;
	private readonly noted = new Set<string>();
	private owed: Record<string, number> = {};
	private carried = new Map<string, number>();
	private second = 0;
	private traffic: { at: number; ok: boolean }[] = [];
	private sampled = 0;
	private carry = 0;
	private sequence = 0;

	constructor(seed = 1) {
		this.random = seeded(seed);
		// eslint-disable-next-line @typescript-eslint/no-this-alias
		const cluster = this;
		this.context = {
			get now() {
				return cluster.now;
			},
			random: this.random,
			send: (from, to, message) => this.send(from, to, message),
			log: (kind, text) => this.log(kind, text)
		};
		for (const id of STORES) {
			const node = new RaftNode(
				id,
				STORES.filter((p) => p !== id),
				{
					elected: (n) => {
						this.counters.elections++;
						this.safety.elected(n);
					},
					committed: (_, index, entry) => {
						const command = this.safety.committed(index, entry);
						this.commit(command ? this.commands.get(command) : undefined);
					}
				}
			);
			node.resetElectionTimer(this.context);
			this.raft.set(id, node);
		}
		for (const id of CONTROLS) this.hosts.set(id, this.freshHost());
	}

	private freshHost = (): Host => ({
		state: initialState(MACHINES),
		watchDue: 0,
		leaseDue: 0,
		loopDue: 0,
		heard: -Infinity,
		holding: {},
		scaleLow: new Map(),
		sentBeats: new Map()
	});

	log = (kind: EventKind, text: string) => {
		this.events.push({ at: this.now, kind, text });
		if (this.events.length > 200) this.events.shift();
	};

	private note = (key: string, kind: EventKind, text: string) => {
		if (this.noted.has(key)) return;
		this.noted.add(key);
		this.log(kind, text);
	};

	isUp = (id: NodeId) => this.status.get(id)!.up;

	/** Whether the network can carry a message between two machines. */
	reachable = (a: NodeId, b: NodeId) => this.status.get(a)!.cut === this.status.get(b)!.cut;

	/** The store leader with the highest term (a stale one may linger in a partition). */
	get leader(): RaftNode | undefined {
		return [...this.raft.values()]
			.filter((n) => this.isUp(n.id) && n.role === 'leader')
			.sort((a, b) => b.term - a.term)[0];
	}

	/** Who holds a lease, as committed and not yet expired. */
	holder = (lease: LeaseName) => {
		const { holder, renewed } = this.truth.leases[lease];
		return holder && this.now - renewed < LEASE_TTL ? holder : undefined;
	};

	private send = (from: NodeId, to: NodeId, message: Message) => {
		if (!this.isUp(from)) return;
		const slow = [from, to].filter((id) => this.status.get(id)!.slow).length;
		const delay =
			(TUNING.latency + this.random() * TUNING.jitter) * this.lag + slow * TUNING.slowPenalty;
		const packet: Packet = {
			from,
			to,
			message,
			sent: this.now,
			arrives: this.now + delay,
			lost: !this.reachable(from, to) || this.random() < this.loss
		};
		this.packets.push(packet);
		this.drawn.push(packet);
	};

	/** A command has been committed for the first time: it is now what happened. */
	private commit = (command: Command | undefined) => {
		const index = this.safety.ledger.length;
		this.truth.revision = index;
		if (!command) return;
		const doomed =
			command.kind === 'delete' && command.planned
				? this.truth.instances.get(command.name)?.app
				: undefined;
		const before = doomed ? readyOf(this.truth, doomed) : 0;
		const result = apply(this.truth, command);
		if (doomed && result === 'ok') {
			const app = this.truth.apps.get(doomed)!;
			const after = readyOf(this.truth, doomed);
			// judged against what there was: faults may already have taken it lower
			this.safety.check(
				'budget',
				after >= Math.min(floorOf(app), before),
				() => `a planned change took ${doomed} from ${before} ready to ${after}`
			);
		}
		this.tally(command, result);
	};

	private tally = (command: Command, result: Result) => {
		if (result === 'fenced') {
			this.counters.fenced++;
			const fence = 'fence' in command ? command.fence : undefined;
			this.note(
				`fenced/${fence?.who}/${fence?.epoch}`,
				'election',
				`refused ${command.kind} from ${fence?.who}: its ${fence?.lease} lease (epoch ${fence?.epoch}) has passed on`
			);
			return;
		}
		if (result !== 'ok') {
			this.counters.conflicts++;
			return;
		}
		this.counters.committed++;
		if (command.kind === 'lease') {
			const { epoch } = this.truth.leases[command.lease];
			this.safety.granted(command.lease, epoch, command.who);
			this.note(
				`lease/${command.lease}/${epoch}`,
				'election',
				`${command.who} takes the ${command.lease} lease (epoch ${epoch})`
			);
		} else if (command.kind === 'bind') {
			const used = cpuUsed(this.truth, command.node);
			this.safety.check('capacity', used <= NODE_CPU, () => `${command.node} promised ${used} cpu`);
			this.log('schedule', `scheduled ${command.name} on ${command.node}`);
		} else if (command.kind === 'unready') {
			this.noted.delete(`ready/${command.node}`);
		} else if (command.kind === 'deploy') {
			this.log('rollout', `rolling out ${command.app} ${command.version}`);
		}
	};

	/** Send a command toward the store. Whether it lands is learnt only by watching. */
	private propose = (from: NodeId, id: string, command: Command) => {
		if (!this.commands.has(id)) this.commands.set(id, command);
		for (const store of STORES) this.send(from, store, { type: 'propose', id, command });
	};

	/** An operator's request, through whichever control-plane host can take it. */
	request = (command: Command) => {
		const host = CONTROLS.find((id) => this.isUp(id) && !this.status.get(id)!.cut);
		if (!host || !this.leader || !this.reachable(host, this.leader.id)) return false;
		this.propose(host, `op:${++this.sequence}`, command);
		return true;
	};

	// ── faults ──────────────────────────────────────────────────────────────────

	kill = (id: NodeId) => {
		const status = this.status.get(id);
		if (!status?.up) return false;
		status.up = false;
		this.agents.get(id)?.reset();
		this.log('fault', `${id} lost power`);
		return true;
	};

	restart = (id: NodeId) => {
		const status = this.status.get(id);
		if (!status || status.up) return false;
		status.up = true;
		this.raft.get(id)?.restart(this.context);
		if (this.hosts.has(id)) this.hosts.set(id, this.freshHost());
		this.log(
			'recovery',
			this.raft.has(id)
				? `${id} is back with its disk: term, vote and log`
				: this.hosts.has(id)
					? `${id} is back with an empty cache, and re-reads the store`
					: `${id} is back with nothing running`
		);
		return true;
	};

	setSlow = (id: NodeId, slow: boolean) => {
		const status = this.status.get(id);
		if (!status || status.slow === slow) return false;
		status.slow = slow;
		this.log(
			slow ? 'fault' : 'recovery',
			slow ? `${id} turns slow: alive, but late` : `${id} is fast again`
		);
		return true;
	};

	/** Put `side` on the far side of a network partition from everything else. */
	partition = (side: readonly NodeId[]) => {
		for (const [id, status] of this.status) status.cut = side.includes(id);
		this.log('fault', `network partition: ${side.join(', ')} cut off from the rest`);
	};

	heal = () => {
		const had = [...this.status.values()].some((s) => s.cut);
		for (const status of this.status.values()) status.cut = false;
		if (had) this.log('recovery', 'partition healed');
		return had;
	};

	/** Make one running instance hang: alive, answering nothing. */
	hang = (name: string) => {
		for (const [node, agent] of this.agents) {
			const container = agent.containers.get(name);
			if (!container || container.hungAt !== undefined) continue;
			container.hungAt = this.now;
			this.log('fault', `${name} on ${node} hangs`);
			return true;
		}
		return false;
	};

	/** Undo every fault, including a bad release. */
	repair = () => {
		this.heal();
		this.loss = 0;
		this.lag = 1;
		this.load.web = 24;
		this.load.api = 16;
		for (const { id } of NODES) {
			this.setSlow(id, false);
			this.restart(id);
		}
	};

	// ── time ────────────────────────────────────────────────────────────────────

	/** Advance by `ms` of simulated time, in fixed steps. */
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
				// also lost if the way closed, or the far end died, while it was in flight
				if (!p.lost && this.isUp(p.to) && this.reachable(p.from, p.to)) this.deliver(p);
			}
		}
		for (const node of this.raft.values()) if (this.isUp(node.id)) node.tick(this.context);
		this.tickHosts();
		this.tickAgents();
		this.tickIngress();
		if (this.now - this.sampled >= SAMPLE_EVERY) this.sample();
	};

	private deliver = ({ from, to, message }: Packet) => {
		const raft = this.raft.get(to);
		if (raft) {
			if (message.type === 'propose') {
				// only the leader appends; the id makes a repeat harmless
				raft.propose(this.context, message.id);
			} else if (message.type === 'watch') {
				// only a leader that can still reach a majority commits, so only it is asked
				if (raft.role === 'leader' && raft.commitIndex > message.since)
					this.send(to, from, { type: 'changes', upto: raft.commitIndex });
				else if (raft.role === 'leader')
					this.send(to, from, { type: 'changes', upto: message.since });
			} else raft.receive(this.context, from, message);
			return;
		}
		const host = this.hosts.get(to);
		if (host) this.onHost(to, host, from, message);
		const agent = this.agents.get(to);
		if (agent && message.type === 'desired')
			agent.sync(this.now, message.revision, message.instances);
		if (to === 'ingress' && message.type === 'endpoints') {
			if (message.revision < this.ingress.revision) return;
			this.ingress.revision = message.revision;
			this.ingress.endpoints = message.byApp;
		}
	};

	// ── the control plane ───────────────────────────────────────────────────────

	private onHost = (id: NodeId, host: Host, from: NodeId, message: Message) => {
		if (message.type === 'changes') {
			host.heard = this.now;
			// apply the committed log in order, exactly as every replica does
			while (host.state.revision < message.upto) {
				const entry = this.safety.ledger[host.state.revision++];
				const command = entry.id ? this.commands.get(entry.id) : undefined;
				if (command) apply(host.state, command);
			}
		} else if (message.type === 'report') {
			const what = JSON.stringify(message.instances);
			const last = host.sentBeats.get(from);
			if (!last || last.what !== what || this.now - last.at >= TUNING.beatEvery) {
				host.sentBeats.set(from, { at: this.now, what });
				this.propose(id, `beat:${from}:${id}:${this.now}`, {
					at: this.now,
					kind: 'beat',
					node: from,
					instances: message.instances
				});
			}
			this.send(id, from, {
				type: 'desired',
				revision: host.state.revision,
				instances: [...host.state.instances.values()]
					.filter((i) => i.node === from)
					.map(({ name, app, version }) => ({ name, app, version }))
			});
		} else if (message.type === 'endpoints?') {
			const byApp: Endpoints = {};
			for (const i of host.state.instances.values()) {
				if (i.ready && i.node) (byApp[i.app] ??= []).push({ name: i.name, node: i.node });
			}
			this.send(id, from, { type: 'endpoints', revision: host.state.revision, byApp });
		}
	};

	private tickHosts = () => {
		for (const [id, host] of this.hosts) {
			if (!this.isUp(id)) continue;
			if (this.now >= host.watchDue) {
				host.watchDue = this.now + TUNING.watchEvery;
				for (const store of STORES)
					this.send(id, store, { type: 'watch', since: host.state.revision });
			}
			const fresh = this.now - host.heard < LEASE_TTL / 2;
			if (this.now >= host.leaseDue) {
				host.leaseDue = this.now + TUNING.leaseEvery;
				for (const name of LEASES) {
					const lease = host.state.leases[name];
					const free = !lease.holder || this.now - lease.renewed >= LEASE_TTL;
					if (fresh && (lease.holder === id || free))
						this.propose(id, `lease:${name}:${id}:${this.now}`, {
							at: this.now,
							kind: 'lease',
							lease: name,
							who: id
						});
				}
			}
			for (const name of LEASES) {
				const lease = host.state.leases[name];
				// it trusts its lease only while it can see it being renewed
				const mine = lease.holder === id && this.now - lease.renewed < LEASE_TTL && fresh;
				if (mine) host.holding[name] ??= this.now;
				else delete host.holding[name];
			}
			if (this.now < host.loopDue) continue;
			host.loopDue = this.now + TUNING.loopEvery;
			this.control(id, host);
		}
	};

	private control = (id: NodeId, host: Host) => {
		const loop = (lease: LeaseName): LoopContext | undefined => {
			const since = host.holding[lease];
			if (since === undefined) return undefined;
			return {
				now: this.now,
				state: host.state,
				since,
				fence: { lease, who: id, epoch: host.state.leases[lease].epoch },
				propose: (command, body) => this.propose(id, command, body),
				note: this.note,
				random: this.random
			};
		};
		const controllers = loop('controllers');
		if (controllers) {
			nodeLifecycle(controllers);
			rollout(controllers);
			drain(controllers);
			autoscale(controllers, this.load, host.scaleLow);
		}
		const scheduler = loop('scheduler');
		if (scheduler) schedule(scheduler);
	};

	// ── the data plane ──────────────────────────────────────────────────────────

	private tickAgents = () => {
		for (const [id, agent] of this.agents) {
			if (!this.isUp(id)) continue;
			const before = [...agent.containers.values()].reduce((n, c) => n + c.restarts, 0);
			agent.tick(
				this.now,
				(app, version) => this.broken.has(`${app}/${version}`),
				this.status.get(id)!.slow ? 3 : 1
			);
			this.counters.restarts +=
				[...agent.containers.values()].reduce((n, c) => n + c.restarts, 0) - before;
			if (this.now < agent.reportDue) continue;
			agent.reportDue = this.now + AGENT.report;
			// try the control-plane hosts in turn
			this.send(id, CONTROLS[agent.turn++ % CONTROLS.length], {
				type: 'report',
				ready: true,
				instances: agent.report()
			});
		}
	};

	/** Whether a request sent to an instance would be answered. */
	private answers = (name: string, node: NodeId) => {
		if (!this.isUp(node) || !this.reachable('ingress', node)) return false;
		const c = this.agents.get(node)!.containers.get(name);
		if (!c || c.phase !== 'Running' || !c.ready || c.hungAt !== undefined) return false;
		if (this.random() < this.loss ** 2) return false;
		const carried = this.carried.get(name) ?? 0;
		if (carried >= TUNING.capacity) return false;
		this.carried.set(name, carried + 1);
		return true;
	};

	private tickIngress = () => {
		if (!this.isUp('ingress')) return;
		if (this.now >= this.ingress.due) {
			this.ingress.due = this.now + TUNING.endpointsEvery;
			for (const host of CONTROLS) this.send('ingress', host, { type: 'endpoints?' });
		}
		const second = Math.floor(this.now / 1000);
		if (second !== this.second) {
			this.second = second;
			this.carried.clear();
		}
		for (const [app, rate] of Object.entries(this.load)) {
			this.owed[app] = (this.owed[app] ?? 0) + (rate * STEP) / 1000;
			for (; this.owed[app] >= 1; this.owed[app]--) this.serve(app);
		}
	};

	private serve = (app: string) => {
		const pool = this.ingress.endpoints[app] ?? [];
		let ok = false;
		let target: NodeId | undefined;
		// one retry on a different instance covers one that has just gone
		for (let attempt = 0; attempt < 2 && !ok && pool.length; attempt++) {
			const endpoint = pool[this.ingress.turn++ % pool.length];
			target = endpoint.node;
			ok = this.answers(endpoint.name, endpoint.node);
		}
		if (ok) this.counters.served++;
		else this.counters.failed++;
		this.traffic.push({ at: this.now, ok });
		if (target && (this.traffic.length % 4 === 0 || !ok)) {
			const packet: Packet = {
				from: 'ingress',
				to: target,
				message: { type: 'traffic', ok },
				sent: this.now,
				arrives: this.now + 260,
				lost: !ok
			};
			this.packets.push(packet);
			this.drawn.push(packet);
		}
	};

	// ── measuring ───────────────────────────────────────────────────────────────

	/** Instances actually serving, whatever the control plane believes. */
	get running() {
		return [...this.agents].reduce(
			(n, [id, agent]) =>
				n + (this.isUp(id) ? [...agent.containers.values()].filter((c) => c.ready).length : 0),
			0
		);
	}

	get desired() {
		return [...this.truth.apps.values()].reduce((n, a) => n + a.replicas, 0);
	}

	get pending() {
		return [...this.truth.instances.values()].filter((i) => !i.node).length;
	}

	/** Whether what is running is what was asked for. */
	get converged() {
		return [...this.truth.apps.values()].every((app) => {
			const mine = [...this.truth.instances.values()].filter((i) => i.app === app.name);
			return (
				mine.length === app.replicas && mine.every((i) => i.ready && i.version === app.version)
			);
		});
	}

	/** Over the last ten seconds. */
	get metrics() {
		const recent = this.traffic.filter((r) => r.at > this.now - WINDOW);
		const ok = recent.filter((r) => r.ok).length;
		const seconds = Math.max(1, Math.min(WINDOW, this.now) / 1000);
		return {
			throughput: ok / seconds,
			success: recent.length ? ok / recent.length : 1,
			running: this.running,
			desired: this.desired,
			pending: this.pending
		};
	}

	private sample = () => {
		this.sampled = this.now;
		this.traffic = this.traffic.filter((r) => r.at > this.now - WINDOW);
		const since = this.traffic.filter((r) => r.at > this.now - SAMPLE_EVERY);
		const rate = 1000 / SAMPLE_EVERY;
		this.history.push({
			at: this.now,
			ok: since.filter((r) => r.ok).length * rate,
			failed: since.filter((r) => !r.ok).length * rate,
			ready: this.running,
			pending: this.pending
		});
		if (this.history.length > HISTORY) this.history.shift();
	};
}
