/**
 * The whole city as one system: every machine of the topology running the service it is, on
 * one clock and one network, with clients arriving at the edge. Pure and deterministic for a
 * seed. This is the one engine that the map, the streets and the last fight are driven by.
 */
import { MACHINES } from '#lib/sims/topology';
import { idsOf, ledgerMembers } from './directory';
import { lostAcks, lostAdds, lostCounts, owners } from './audit';
import { alertsFrom, type Alert, type Sample } from './alerts';
import { Env } from './env';
import type { Message } from './messages';
import { Workload, type Request } from './workload';
import { ORCH } from './services/orchestrator';
import { Agent } from './services/agent';
import { Telemetry } from './telemetry';
import { Cache } from './services/cache';
import { Control, type Said } from './services/control';
import { Gateway } from './services/gateway';
import { Batch, Derived } from './services/derived';
import { Ingress } from './services/ingress';
import { Pump } from './services/pump';
import { Ledger } from './services/ledger';
import { SLOTS } from './partition';
import { EventLog } from './services/log';
import { Platform } from './services/platform';
import { Registry } from './services/registry';
import { STEP, World } from './world';

const ZONE_ORDER = { a: 0, b: 1, c: 2, w: 0 } as const;

type Starts = { boot: (ctx: ReturnType<World<Message>['contextOf']>) => void };

export class City {
	readonly world: World<Message>;
	readonly env = new Env();
	readonly workload: Workload;
	/** What the machines' talk shows: traffic between wards, load, and the path of a followed request. */
	readonly telemetry = new Telemetry();
	private n = 0;
	readonly history: Sample[] = [];
	alerts: Alert[] = [];
	private lastSample = 0;
	private checkedAcks = 0;
	private samples = 0;

	constructor(seed = 1) {
		this.world = new World<Message>(seed);
		this.workload = new Workload(this.world.random);
		const { world, env } = this;
		const control = idsOf('control');
		const log = idsOf('log');
		for (const m of MACHINES) {
			switch (m.service) {
				case 'ingress':
					world.install(m.id, new Ingress(m.id, env));
					break;
				case 'registry':
					world.install(m.id, new Registry(m.id, env));
					break;
				case 'gateway':
					world.install(m.id, new Gateway(m.id, env));
					break;
				case 'platform':
					world.install(m.id, new Platform(m.id, env));
					break;
				case 'cache':
					world.install(m.id, new Cache(m.id, env));
					break;
				case 'control':
					world.install(m.id, new Control(m.id, control, env));
					break;
				case 'log':
					world.install(m.id, new EventLog(m.id, log, env));
					break;
				case 'consumers':
					world.install(
						m.id,
						new Pump(
							m.id,
							{
								prefix: 'partition',
								targets: [...idsOf('graph'), ...idsOf('search')],
								prefers: [ZONE_ORDER[m.zone]],
								hand: (records, partition, epoch, holder) => ({
									type: 'apply',
									partition,
									records,
									epoch,
									holder
								})
							},
							env
						)
					);
					break;
				case 'relay':
					world.install(
						m.id,
						new Pump(
							m.id,
							{
								prefix: 'bridge',
								targets: idsOf('mirror'),
								// one relay takes the whole bridge; the others wait their turn
								prefers: m.zone === 'a' ? [0, 1, 2] : [],
								hand: (records, partition, epoch) => ({
									type: 'ship',
									partition,
									records,
									epoch
								})
							},
							env
						)
					);
					break;
				case 'batch': {
					const derived = new Derived(m.id, env);
					const pump = new Pump(
						m.id,
						{
							prefix: `batch/${m.id}`,
							targets: [m.id],
							prefers: [0, 1, 2],
							hand: (records, partition, epoch, holder) => ({
								type: 'apply',
								partition,
								records,
								epoch,
								holder
							})
						},
						env
					);
					world.install(m.id, new Batch(derived, pump));
					break;
				}
				case 'graph':
				case 'search':
				case 'mirror':
					world.install(m.id, new Derived(m.id, env));
					break;
				case 'ledger':
					world.install(
						m.id,
						new Ledger(m.id, m.shard!, ledgerMembers(m.shard!), log, env)
					);
					break;
			}
		}
		for (const m of MACHINES) world.attach(m.id, new Agent(m.id));
		for (const m of MACHINES) {
			const actor = world.actor<Starts & never>(m.id) as unknown as
				Partial<Starts> | undefined;
			actor?.boot?.(world.contextOf(m.id));
		}
		world.network.observe = this.telemetry.note;
		world.after = this.step;
	}

	get now() {
		return this.world.now;
	}

	run = (ms: number) => this.world.run(ms);

	/** Clients arrive at whichever edge machine is up (their DNS would steer them). */
	/** Clients wait while the groups elect their first leaders: a city is already running when you arrive. */
	static readonly WARMUP = 5000;

	/** How many records of the log a store has yet to apply. */
	lag = (id: string) => {
		const ends = [0, 1, 2].map((p) =>
			Math.max(
				0,
				...this.of('log')
					.filter((l) => this.world.isUp(l))
					.map((l) => this.world.actor<EventLog>(l)!.partitions[p].length)
			)
		);
		const store = this.derived(id);
		return ends.reduce((n, end, p) => n + Math.max(0, end - (store?.next.get(p) ?? 0)), 0);
	};

	/** The derived store on a machine (a batch machine wraps one). */
	derived = (id: string): Derived | undefined => {
		const actor = this.world.actor<Derived | Batch>(id);
		return actor instanceof Batch ? actor.derived : actor;
	};

	private sample = () => {
		const m = this.env.metrics;
		m.trim(this.world.now);
		const up = (ids: string[]) => ids.filter((id) => this.world.isUp(id));
		const graphs = up(this.of('graph'));
		const mirrors = up(this.of('mirror'));
		this.history.push({
			at: this.now,
			served: m.served,
			failed: m.failed,
			shed: m.shed.critical + m.shed.normal + m.shed.bulk,
			limited: m.limited,
			breakers: m.breakerOpened,
			deadLetters: m.deadLettered,
			p99: m.quantile(0.99),
			errorRate: m.errorRate(),
			lag: graphs.length ? Math.max(...graphs.map(this.lag)) : 0,
			mirrorLag: mirrors.length ? Math.max(...mirrors.map(this.lag)) : 0,
			stale: m.staleServed
		});
		if (this.history.length > 400) this.history.shift();
		// every acknowledged write must be in its shard's committed log; sets must keep every add
		const lost = lostAcks(this, this.checkedAcks);
		this.checkedAcks = this.env.audit.acked.length;
		this.env.safety.check(
			'acked-write-durable',
			lost.length === 0,
			() => `${lost[0]?.id} on ${lost[0]?.key} was acknowledged but is not in the log`
		);
		const serving = owners(this);
		this.env.safety.check(
			'one-owner',
			serving.every((shards) => shards.length <= 1),
			() => `slot ${serving.findIndex((s) => s.length > 1)} is served by two shards at once`
		);
		if (++this.samples % 15 === 0) {
			const missing = [...lostAdds(this), ...lostCounts(this)];
			this.env.safety.check('no-write-lost', missing.length === 0, () => missing[0]);
		}
		this.alerts = alertsFrom(this.history);
	};

	private step = () => {
		if (this.world.now - this.lastSample >= 1000) {
			this.lastSample = this.world.now;
			if (this.world.now >= City.WARMUP) this.sample();
		}
		const edge = idsOf('ingress').filter((id) => this.world.isUp(id) && !this.isCordoned(id));
		if (!edge.length || this.world.now < City.WARMUP) return;
		for (const request of this.workload.arrivals(STEP)) this.submit(request, edge);
	};

	private submit = (request: Request, edge: string[]) => {
		const to = edge[this.n++ % edge.length];
		this.accept(to, request);
	};

	/** One request, in at a named edge machine. */
	accept = (to: string, request: Request, done?: (ok: boolean) => void, trace?: string) => {
		const ingress = this.world.actor<Ingress>(to)!;
		ingress.accept(
			this.world.contextOf(to),
			request.id,
			request.client,
			request.op,
			request.priority,
			(result) => {
				this.workload.heard(request, result);
				done?.(result.ok);
			},
			trace
		);
	};

	// ── the control plane, as an operator sees it ─────────────────────────────

	/** The control plane's leader, if it has one now. */
	controlLeader = (): Control | undefined =>
		idsOf('control')
			.filter((id) => this.world.isUp(id))
			.map((id) => this.world.actor<Control>(id)!)
			.find((c) => c.group.leadingNow(this.now));

	/** What the control plane has committed, as its best-informed live member holds it. */
	controlView = (): Control | undefined =>
		this.controlLeader() ??
		idsOf('control')
			.filter((id) => this.world.isUp(id))
			.map((id) => this.world.actor<Control>(id)!)
			.sort((a, b) => b.group.node.commitIndex - a.group.node.commitIndex)[0];

	private ask = (
		id: string | undefined,
		run: (c: Control, ctx: ReturnType<World<Message>['contextOf']>) => Said
	): Said => {
		const leader = this.controlLeader();
		if (!leader) return { ok: false, said: 'the control plane has no leader' };
		if (id && !this.world.machines.includes(id))
			return { ok: false, said: `no machine called '${id}'` };
		return run(leader, this.world.contextOf(leader.self));
	};

	/** Take a stateless machine out of service, or put it back. */
	cordon = (id: string, on = true): Said => this.ask(id, (c, ctx) => c.cordon(ctx, id, on));
	/** Move a slot of keys to another shard. */
	moveSlot = (slot: number, to: number): Said =>
		this.ask(undefined, (c, ctx) => c.beginMove(ctx, slot, to));
	/** Spread the slots evenly across the shards. */
	evenOut = (): Said => this.ask(undefined, (c, ctx) => c.evenOut(ctx));

	/** Follow one request through the city: read a key at the edge, and watch where it goes. */
	trace = (
		key = 'count:hot',
		edge = idsOf('ingress').find((id) => this.world.isUp(id))
	): string | undefined => {
		if (!edge) return undefined;
		const id = `trace/${this.traces++}`;
		this.telemetry.begin(id, this.now);
		this.accept(
			edge,
			{
				id,
				client: 'trace',
				op: { kind: 'read', key },
				priority: 'critical'
			},
			(ok) => this.telemetry.finish(id, this.now, ok),
			id
		);
		return id;
	};
	private traces = 0;

	/** The job a machine is running, and how far along it is (0..1). */
	jobOn = (machine: string): { name: string; epoch: number; progress: number } | undefined => {
		const agent = this.world.agent<Agent>(machine);
		const [first] = agent?.running ?? [];
		if (!first || !this.world.isUp(machine)) return undefined;
		const [name, job] = first;
		return {
			name,
			epoch: job.epoch,
			progress: Math.min(1, (this.now - job.startedAt) / ORCH.jobRun)
		};
	};

	/** Seconds since a machine last told the control plane it was alive. */
	sinceBeat = (machine: string) =>
		(this.now - (this.world.agent<Agent>(machine)?.lastBeat ?? -Infinity)) / 1000;

	/** Whether a machine has been told to stand aside. */
	isCordoned = (id: string) => this.world.agent<Agent>(id)?.cordoned === true;

	/** The shard serving each slot right now, by what the shards themselves hold (not the plan). */
	slotOwners = () => owners(this);
	readonly slotCount = SLOTS;

	of = (service: Parameters<World<Message>['of']>[0]) => this.world.of(service);
}
