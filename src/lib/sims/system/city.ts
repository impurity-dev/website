/**
 * The whole city as one system: every machine of the topology running the service it is, on
 * one clock and one network, with clients arriving at the edge. Pure and deterministic for a
 * seed. This is the one engine that the map, the streets and the last fight are driven by.
 */
import type { AppName } from './services/fleet';
import { construct, type Make } from '#lib/core/make';
import { token } from '#lib/core/scope';
import { MACHINES } from '#lib/sims/topology';
import { idsOf, ledgerMembers } from './directory';
import { disagreements, lostAcks, lostAdds, lostCounts, owners } from './audit';
import { alertsFrom, type Alert, type Sample } from './alerts';
import { Env } from './env';
import type { Message } from './messages';
import { Workload, type Request } from './workload';
import { ORCH } from './services/orchestrator';
import { Agent } from './services/agent';
import { Serving } from './services/serving';
import { Telemetry } from './telemetry';
import { Cache } from './services/cache';
import { Control, type Said } from './services/control';
import { Gateway } from './services/gateway';
import { Batch, Derived } from './services/derived';
import { Ingress } from './services/ingress';
import { Pump } from './services/pump';
import { Ledger } from './services/ledger';
import type { Group } from './group';
import { SLOTS } from './partition';
import { EventLog } from './services/log';
import { Platform } from './services/platform';
import { ServiceRegistry } from './services/registry';
import { STEP, Cluster } from './cluster';

const ZONE_ORDER = { a: 0, b: 1, c: 2, w: 0 } as const;

type Starts = { boot: (ctx: ReturnType<Cluster<Message>['contextOf']>) => void };

export type CityProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    seed?: number;
    /** The environment the city's parts read and change; a fresh one if none is handed in. */
    env?: Env;
    /** What the machines' talk shows; a fresh one if none is handed in. */
    telemetry?: Telemetry;
};

/** Makes a city: injected where a city is wanted, so a test can hand in a small or stubbed one. */
export type CityFactory = (props?: CityProps) => City;
export const CITIES = token<CityFactory>('cities');
// eslint-disable-next-line no-restricted-syntax -- a create/serve function or static create makes the instance it returns
export const createCity: CityFactory = (props) => new City(props);

export class City {
    protected readonly make: Make;
    readonly world: Cluster<Message>;
    readonly env: Env;
    readonly workload: Workload;
    /** What the machines' talk shows: traffic between wards, load, and the path of a followed request. */
    readonly telemetry: Telemetry;
    private n = 0;
    readonly history: Sample[] = [];
    alerts: Alert[] = [];
    /** What the apps do for their users. */
    readonly serving: Serving;
    private lastSample = 0;
    private checkedAcks = 0;
    private samples = 0;

    constructor(props: CityProps = {}) {
        this.make = props.make ?? construct;
        const { seed = 1 } = props;
        this.env = props.env ?? this.make(Env, { make: this.make });
        this.telemetry = props.telemetry ?? this.make(Telemetry);
        this.world = this.make(Cluster<Message>, { make: this.make, seed });
        this.workload = this.make(Workload, { random: this.world.random });
        const { world, env } = this;
        const control = idsOf('control');
        const log = idsOf('log');
        for (const m of MACHINES) {
            switch (m.service) {
                case 'ingress':
                    world.install(m.id, this.make(Ingress, { self: m.id, env }));
                    break;
                case 'registry':
                    world.install(m.id, this.make(ServiceRegistry, { self: m.id, env }));
                    break;
                case 'gateway':
                    world.install(m.id, this.make(Gateway, { self: m.id, env }));
                    break;
                case 'platform':
                    world.install(m.id, this.make(Platform, { make: this.make, self: m.id, env }));
                    break;
                case 'cache':
                    world.install(m.id, this.make(Cache, { make: this.make, self: m.id, env }));
                    break;
                case 'control':
                    world.install(m.id, this.make(Control, { make: this.make, self: m.id, members: control, env }));
                    break;
                case 'log':
                    world.install(m.id, this.make(EventLog, { make: this.make, self: m.id, members: log, env }));
                    break;
                case 'consumers':
                    world.install(
                        m.id,
                        this.make(Pump, {
                            self: m.id,
                            config: {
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
                        })
                    );
                    break;
                case 'relay':
                    world.install(
                        m.id,
                        this.make(Pump, {
                            self: m.id,
                            config: {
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
                        })
                    );
                    break;
                case 'batch': {
                    const derived = this.make(Derived, { self: m.id, env });
                    const pump = this.make(Pump, {
                        self: m.id,
                        config: {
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
                    });
                    world.install(m.id, this.make(Batch, { derived, pump }));
                    break;
                }
                case 'graph':
                case 'search':
                case 'mirror':
                    world.install(m.id, this.make(Derived, { self: m.id, env }));
                    break;
                case 'ledger':
                    world.install(
                        m.id,
                        this.make(Ledger, {
                            make: this.make,
                            self: m.id,
                            shard: m.shard!,
                            members: ledgerMembers(m.shard!),
                            logMembers: log,
                            env
                        })
                    );
                    break;
            }
        }
        for (const m of MACHINES) world.attach(m.id, this.make(Agent, { make: this.make, self: m.id, env, network: world.network }));
        for (const m of MACHINES) {
            const actor = world.actor<Starts & never>(m.id) as unknown as Partial<Starts> | undefined;
            actor?.boot?.(world.contextOf(m.id));
        }
        this.serving = this.make(Serving, {
            step: STEP,
            random: world.random,
            cluster: world,
            city: this,
            load: env.load
        });
        world.network.observe = this.telemetry.note;
        world.after = this.step;
    }

    get now() {
        return this.world.now;
    }

    log = (kind: 'fault', text: string) => this.world.log(kind, text);

    run = (ms: number) => this.world.run(ms);

    /** Clients arrive at whichever edge machine is up (their DNS would steer them). */
    /** Clients wait while the groups elect their first leaders: a city is already running when you arrive. */
    static readonly WARMUP = 5000;

    /** How many records the log holds of a partition, by whichever of its machines holds most. */
    logEnd = (partition: number) =>
        Math.max(
            0,
            ...this.of('log')
                .filter((l) => this.world.isUp(l))
                .map((l) => this.world.actor<EventLog>(l)!.partitions[partition].length)
        );

    /** How many records of the log a store has yet to apply. */
    lag = (id: string) => {
        const ends = [0, 1, 2].map(this.logEnd);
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
        this.env.safety.check('acked-write-durable', lost.length === 0, () => `${lost[0]?.id} on ${lost[0]?.key} was acknowledged but is not in the log`);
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
        this.drained(graphs, mirrors);
    };

    /** Once everything is read and nothing new is on its way, the stores must agree and be whole. */
    private drained = (graphs: string[], mirrors: string[]) => {
        const writes = this.env.journeys.recent;
        const newest = Math.max(0, ...writes.map((j) => j.logged ?? j.born));
        if (!graphs.length || !mirrors.length || this.now - newest < 3000) return;
        if (![...graphs, ...mirrors].every((id) => this.lag(id) === 0)) return;
        const store = this.derived(graphs[0])!;
        const missing = writes.find((j) => j.logged !== undefined && this.now - j.logged > 3000 && !j.id.endsWith('!') && !store.effects.has(j.id));
        this.env.safety.check('complete', !missing, () => `${graphs[0]} never applied ${missing?.id}`);
        const differ = disagreements(this, [graphs[0], mirrors[0]]);
        this.env.safety.check('converge', !differ.length, () => `the regions disagree: ${differ.slice(0, 2).join('; ')}`);
    };

    private step = () => {
        if (this.world.now >= City.WARMUP) this.serving.tick(this.world.now);
        if (this.world.now - this.lastSample >= 1000) {
            this.lastSample = this.world.now;
            if (this.world.now >= City.WARMUP) this.sample();
        }
        const edge = idsOf('ingress').filter((id) => this.world.isUp(id) && !this.isCordoned(id));
        if (!edge.length || this.world.now < City.WARMUP) return;
        for (const request of this.workload.arrivals(STEP)) this.submit(request, edge);
    };

    private submit = (request: Request, edge: string[]) => {
        if (request.op.kind === 'write') this.env.journeys.born(request.id, request.op.key, this.now);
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

    private ask = (id: string | undefined, run: (c: Control, ctx: ReturnType<Cluster<Message>['contextOf']>) => Said): Said => {
        const leader = this.controlLeader();
        if (!leader) return { ok: false, said: 'the control plane has no leader' };
        if (id && !this.world.machines.includes(id)) return { ok: false, said: `no machine called '${id}'` };
        return run(leader, this.world.contextOf(leader.self));
    };

    /** The consensus group a machine belongs to, if it is a member of one. */
    groupOf = (id: string): Group | undefined => {
        const actor = this.world.actor<Ledger | EventLog | Control>(id);
        return actor && 'group' in actor ? actor.group : undefined;
    };

    /** Take a machine out of service, or put it back. */
    cordon = (id: string, on = true): Said => this.ask(id, (c, ctx) => c.cordon(ctx, id, on));
    /** Take a worker out of service and empty it, one instance at a time. */
    drain = (id: string): Said => this.ask(id, (c, ctx) => c.cordon(ctx, id, true, true));
    /** Roll an app out to a version. */
    release = (app: AppName, version: string): Said => this.ask(undefined, (c, ctx) => c.release(ctx, app, version));
    /** Set how many of an app should run. */
    scale = (app: AppName, replicas: number): Said => this.ask(undefined, (c, ctx) => c.scale(ctx, app, replicas));

    /** Cut the bridge between the regions, or mend it. */
    splitRegions = (cut: boolean) => {
        if (this.world.network.bridgeCut === cut) return false;
        this.world.network.cutBridge(cut);
        this.world.log(cut ? 'fault' : 'recovery', cut ? 'the bridge to the west region is cut' : 'the bridge is mended');
        return true;
    };

    /** Build every store again from the log, the one record of what happened. */
    rebuild = (): boolean => {
        const log = this.of('log').filter((id) => this.world.isUp(id));
        if (!this.controlLeader() || !log.some((id) => this.world.actor<EventLog>(id)!.group.leadingNow(this.now))) return false;
        for (const id of [...this.of('graph'), ...this.of('search'), ...this.of('mirror'), ...this.of('batch')]) this.derived(id)?.restart();
        this.env.safety.forget('applied-once', 'monotonic', 'complete', 'converge', 'in-order');
        this.world.log('data', 'every store is being rebuilt from the log');
        return true;
    };

    /** Deploy consumers that can read what they could not, and read it all again. */
    replay = (): number => {
        const set = this.deadLetters;
        this.env.fixed = true;
        for (const pump of this.pumps()) pump.deadLetters.splice(0);
        if (set) this.rebuild();
        return set;
    };

    /** Every pump that hands the log's records on: the consumers' and the batch's own. */
    private pumps = (): Pump[] =>
        [...this.of('consumers'), ...this.of('batch')].flatMap((id) => {
            const actor = this.world.actor<Pump | Batch>(id);
            return actor instanceof Batch ? [actor.pump] : actor ? [actor] : [];
        });

    /** Records set aside as malformed, by every pump together (each is set aside once). */
    get deadLetters() {
        const ids = new Set<string>();
        for (const pump of this.pumps()) for (const d of pump.deadLetters) ids.add(d.event.id);
        return ids.size;
    }

    /** The apps and their instances, as the control plane holds them. */
    get fleet() {
        return this.controlView()?.orchestrator.fleet;
    }
    /** The instances a machine is running. */
    containersOn = (id: string) => this.world.agent<Agent>(id)?.containers;
    /** Make one running instance hang: alive, answering nothing. */
    hang = (name: string) => {
        for (const id of this.world.machines) {
            if (this.world.isUp(id) && this.containersOn(id)?.hang(name, this.now)) {
                this.world.log('fault', `${name} on ${id} hangs`);
                return true;
            }
        }
        return false;
    };
    /** Move a slot of keys to another shard. */
    moveSlot = (slot: number, to: number): Said => this.ask(undefined, (c, ctx) => c.beginMove(ctx, slot, to));
    /** Spread the slots evenly across the shards. */
    evenOut = (): Said => this.ask(undefined, (c, ctx) => c.evenOut(ctx));

    /** Follow one request through the city: read a key at the edge, and watch where it goes. */
    trace = (key = 'count:hot', edge = idsOf('ingress').find((id) => this.world.isUp(id))): string | undefined => {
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
    sinceBeat = (machine: string) => (this.now - (this.world.agent<Agent>(machine)?.lastBeat ?? -Infinity)) / 1000;

    /** Whether a machine has been told to stand aside. */
    isCordoned = (id: string) => this.world.agent<Agent>(id)?.cordoned === true;

    /** The shard serving each slot right now, by what the shards themselves hold (not the plan). */
    slotOwners = () => owners(this);
    readonly slotCount = SLOTS;

    of = (service: Parameters<Cluster<Message>['of']>[0]) => this.world.of(service);
}
