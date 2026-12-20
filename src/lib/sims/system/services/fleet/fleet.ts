/**
 * The apps the city runs for its users, and the loops that keep them as wanted. What is wanted
 * (each app's version and replica count) and what is placed (each instance, on which worker,
 * and whether it is ready) is state in the control plane's log, so every member agrees and a
 * new leader carries on from what was committed.
 *
 * Each loop is level-triggered: the leader looks at the state as committed, works out what
 * differs from what is wanted, and asks for the next small step. A lost or refused request
 * needs no handling: the difference is still there next time round.
 *
 * - **Rollout**: keep each app at its replica count and version, replacing old instances a step
 *   at a time (one extra at most) and never below the app's minimum of ready ones.
 * - **Scheduler**: place a waiting instance on a ready, open worker with room, spreading an app.
 * - **Drain**: empty a machine one instance at a time, as the same minimums allow.
 * - **Autoscaler**: follow the load out at once, and back in only once it has stayed low.
 * - **Eviction**: what ran on a machine silent for long is replaced elsewhere, unless most of
 *   the workers look dead at once (the likelier fault is the leader's own).
 *
 * Simplification: an instance's work is nothing. What is real is where it is placed, whether
 * it is ready, and how a release or a loss moves it.
 */
import { Registry } from '#lib/core/lifecycle/registry';
import { Tally } from '#lib/core/data/tally';
import type { StateMachineId } from '#lib/sims/topology';
import type { Safety } from '#lib/sims/system/ops/safety';

export const NODE_CPU = 8;

const FLEET = {
    /** Silence after which what ran on a machine is replaced. */
    evictAfter: 9000,
    /** Requests a second one instance is scaled to carry. */
    targetLoad: 7,
    /** How long load must stay low before scaling down. */
    scaleDownAfter: 15_000,
    /** Extra instances a rollout may run at once. */
    surge: 1
} as const;

export type Phase = 'Pending' | 'Starting' | 'Running' | 'CrashLoop';
export type InstanceReport = { name: string; phase: Phase; ready: boolean; restarts: number };
/** What a machine's agent is told to run. */
export type Assigned = { name: string; app: AppName; version: string };

export type Instance = InstanceReport & {
    app: AppName;
    version: string;
    node: StateMachineId | undefined;
};

/** The apps the platform runs. */
export const APP_NAMES = ['web', 'api', 'jobs'] as const;
export type AppName = (typeof APP_NAMES)[number];

/** Whether what was typed names an app. */
export const isAppName = (word: string | undefined): word is AppName => (APP_NAMES as readonly (string | undefined)[]).includes(word);

export type App = {
    name: AppName;
    replicas: number;
    cpu: number;
    version: string;
    previous: string | undefined;
    /** Planned changes never leave fewer ready than this. */
    minAvailable: number;
    /** Takes user traffic. */
    serves: boolean;
    autoscale: { min: number; max: number } | undefined;
};

export const APPS: readonly App[] = [
    {
        name: 'web',
        replicas: 4,
        cpu: 2,
        version: 'v1',
        previous: undefined,
        minAvailable: 3,
        serves: true,
        autoscale: { min: 4, max: 14 }
    },
    {
        name: 'api',
        replicas: 3,
        cpu: 2,
        version: 'v1',
        previous: undefined,
        minAvailable: 2,
        serves: true,
        autoscale: { min: 3, max: 8 }
    },
    {
        name: 'jobs',
        replicas: 2,
        cpu: 1,
        version: 'v1',
        previous: undefined,
        minAvailable: 1,
        serves: false,
        autoscale: undefined
    }
];

export type FleetEntry =
    | { t: 'app-deploy'; app: AppName; version: string }
    | { t: 'app-scale'; app: AppName; replicas: number }
    | { t: 'inst-new'; name: string; app: AppName; version: string }
    | { t: 'inst-bind'; name: string; node: StateMachineId }
    /** `planned` removals respect the app's minimum; those replacing lost machines cannot. */
    | { t: 'inst-drop'; name: string; planned: boolean }
    | ({ t: 'inst-state' } & InstanceReport);

const FLEET_KINDS: ReadonlySet<string> = new Set(['app-deploy', 'app-scale', 'inst-new', 'inst-bind', 'inst-drop', 'inst-state']);

export const isFleetEntry = (entry: { t: string }): entry is FleetEntry => FLEET_KINDS.has(entry.t);

/** What the loops need to know of a machine, from the orchestrator's record of it. */
export type Worker = { ready: boolean; cordoned: boolean; draining: boolean };

export type Proposal = { id: string; data: FleetEntry };

/** What the leader's plan is given beyond the state. */
export type Planning = {
    now: number;
    random: () => number;
    /** The workers, as committed. */
    workers: ReadonlyMap<StateMachineId, Worker>;
    /** How long each has been silent to this leader. */
    silence: (node: StateMachineId) => number;
    /** The requests a second each app is getting. */
    load: Tally;
    /** Asks for a thing at most every so often; `true` if it should be asked now. */
    once: (key: string) => boolean;
    note: (key: string, kind: 'fault' | 'schedule' | 'rollout', text: string) => void;
};

const floorOf = (app: App) => Math.max(0, Math.min(app.minAvailable, app.replicas - 1));

const suffix = (random: () => number) =>
    Math.floor(random() * 36 ** 4)
        .toString(36)
        .padStart(4, '0');

export type FleetProps = {
    safety: Safety;
};

export class Fleet {
    readonly apps = new Registry<App>({ what: 'app' });
    readonly instances = new Registry<Instance>({ what: 'instance' });
    /** How many fleet entries have been applied: ids change as the state does. */
    revision = 0;
    /** The leader's own: when load first fell below what an app has. */
    private readonly low = new Tally();
    /** What each machine's agent last said it was running, as this leader heard it. */
    private readonly reports = new Registry<Registry<InstanceReport>>({ what: 'node' });
    private readonly safety: Safety;

    constructor(props: FleetProps) {
        const { safety } = props;
        this.safety = safety;
        this.reset();
    }

    reset = () => {
        this.apps.clear();
        for (const app of APPS) this.apps.put(app.name, { ...app });
        this.instances.clear();
        this.revision = 0;
        this.forgetHearing();
    };

    forgetHearing = () => {
        this.low.clear();
        this.reports.clear();
    };

    /** What an agent said about its instances. */
    heard = (node: StateMachineId, reports: readonly InstanceReport[]) => void this.reports.put(node, this.reportsOf(reports));

    private reportsOf = (reports: readonly InstanceReport[]) => {
        const by = new Registry<InstanceReport>({ what: 'instance' });
        for (const r of reports) by.put(r.name, r);
        return by;
    };

    of = (app: AppName) => [...this.instances.values()].filter((i) => i.app === app);
    readyOf = (app: AppName) => this.of(app).filter((i) => i.ready).length;
    cpuUsed = (node: StateMachineId) => [...this.instances.values()].reduce((sum, i) => sum + (i.node === node ? this.apps.find(i.app)!.cpu : 0), 0);
    /** Instances ready, of every app. */
    get readyCount() {
        return [...this.instances.values()].filter((i) => i.ready).length;
    }
    /** Instances waiting for a place. */
    get pending() {
        return [...this.instances.values()].filter((i) => !i.node).length;
    }
    /** Whether what is committed is what was asked for, and all of it is ready. */
    get converged() {
        return [...this.apps.values()].every((app) => {
            const mine = this.of(app.name);
            return mine.length === app.replicas && mine.every((i) => i.ready && i.version === app.version);
        });
    }

    /** What a machine's agent should be running, as committed. */
    assigned = (node: StateMachineId): Assigned[] => [...this.instances.values()].filter((i) => i.node === node).map(({ name, app, version }) => ({ name, app, version }));

    /** A machine heard from again, or not heard from: what ran on it is no longer ready. */
    nodeReady = (node: StateMachineId, ready: boolean) => {
        if (ready) return;
        for (const i of this.instances.values()) if (i.node === node) i.ready = false;
    };

    /** Apply one committed entry; the same entries in the same order give every member the same state. */
    apply = (data: FleetEntry, nodes: ReadonlyMap<StateMachineId, Worker>) => {
        this.revision++;
        if (data.t === 'app-deploy') {
            const app = this.apps.find(data.app);
            if (!app || app.version === data.version) return;
            app.previous = app.version;
            app.version = data.version;
        } else if (data.t === 'app-scale') {
            const app = this.apps.find(data.app);
            if (app) app.replicas = data.replicas;
        } else if (data.t === 'inst-new') {
            const app = this.apps.find(data.app);
            if (this.instances.has(data.name) || !app || app.version !== data.version) return;
            this.instances.put(data.name, {
                name: data.name,
                app: data.app,
                version: data.version,
                node: undefined,
                phase: 'Pending',
                ready: false,
                restarts: 0
            });
        } else if (data.t === 'inst-bind') {
            const i = this.instances.find(data.name);
            const node = nodes.get(data.node);
            if (!i || i.node || !node?.ready || node.cordoned) return;
            if (this.cpuUsed(data.node) + this.apps.find(i.app)!.cpu > NODE_CPU) return;
            i.node = data.node;
            i.phase = 'Starting';
            const used = this.cpuUsed(data.node);
            this.safety.check('capacity', used <= NODE_CPU, () => `${data.node} was promised ${used} cpu`);
        } else if (data.t === 'inst-drop') {
            const i = this.instances.find(data.name);
            if (!i) return;
            const app = this.apps.find(i.app)!;
            const before = this.readyOf(app.name);
            if (data.planned && i.ready && before - 1 < floorOf(app)) return;
            this.instances.delete(data.name);
            if (data.planned) {
                const after = this.readyOf(app.name);
                // judged against what there was: faults may already have taken it lower
                this.safety.check('budget', after >= Math.min(floorOf(app), before), () => `a planned change took ${app.name} from ${before} ready to ${after}`);
            }
        } else {
            const i = this.instances.find(data.name);
            if (!i) return;
            // ready only on a machine that is ready
            const ready = data.ready && !!i.node && nodes.get(i.node)?.ready === true;
            Object.assign(i, { phase: data.phase, ready, restarts: data.restarts });
        }
    };

    // ── the loops ────────────────────────────────────────────────────────────

    plan = (p: Planning): Proposal[] => {
        const out: Proposal[] = [];
        const propose = (id: string, data: FleetEntry) => {
            if (p.once(id)) out.push({ id, data });
        };
        this.observe(p, propose);
        this.evict(p, propose);
        this.rollout(p, propose);
        this.drain(p, propose);
        this.autoscale(p, propose);
        this.schedule(p, propose);
        return out;
    };

    /** What the agents say, put in the log when it differs from what is committed. */
    private observe = (p: Planning, propose: (id: string, data: FleetEntry) => void) => {
        for (const i of this.instances.values()) {
            const worker = i.node ? p.workers.get(i.node) : undefined;
            if (!i.node || !worker?.ready) continue;
            const said = this.reports.find(i.node)?.find(i.name) ?? {
                name: i.name,
                phase: 'Starting' as Phase,
                ready: false,
                restarts: i.restarts
            };
            if (said.phase === i.phase && said.ready === i.ready && said.restarts === i.restarts) continue;
            propose(`is:${i.name}:${said.phase}:${said.ready}:${said.restarts}:${this.revision}`, {
                t: 'inst-state',
                ...said
            });
        }
    };

    /** Replace what ran on machines that stay silent. */
    private evict = (p: Planning, propose: (id: string, data: FleetEntry) => void) => {
        const lost = [...p.workers].filter(([id, w]) => !w.ready && p.silence(id) > FLEET.evictAfter);
        if (!lost.length) return;
        const silent = [...p.workers.keys()].filter((id) => p.silence(id) > 5000);
        if (silent.length > p.workers.size / 2) {
            p.note(`storm/${this.revision >> 4}`, 'fault', `${silent.length}/${p.workers.size} machines silent at once: holding all evictions`);
            return;
        }
        for (const [id] of lost) {
            for (const i of this.instances.values()) {
                if (i.node !== id) continue;
                p.note(`evict/${i.name}`, 'schedule', `${i.name} evicted from lost ${id}`);
                propose(`lost:${i.name}`, { t: 'inst-drop', name: i.name, planned: false });
            }
        }
    };

    /** Which instance costs least to lose: unplaced, then unready, then from the fullest app node. */
    private leastValuable = (instances: Instance[]) => {
        const crowd = (i: Instance) => instances.filter((o) => o.node === i.node).length;
        return [...instances].sort((a, b) => Number(!!a.node) - Number(!!b.node) || Number(a.ready) - Number(b.ready) || crowd(b) - crowd(a) || a.name.localeCompare(b.name))[0];
    };

    private rollout = (p: Planning, propose: (id: string, data: FleetEntry) => void) => {
        for (const app of this.apps.values()) {
            const all = this.of(app.name);
            const current = all.filter((i) => i.version === app.version);
            const old = all.filter((i) => i.version !== app.version);
            const room = app.replicas + (old.length ? FLEET.surge : 0) - all.length;
            const missing = Math.min(room, app.replicas - current.length);
            for (let n = 0; n < missing; n++) {
                const name = `${app.name}-${suffix(p.random)}`;
                propose(`create:${name}`, {
                    t: 'inst-new',
                    name,
                    app: app.name,
                    version: app.version
                });
            }
            let surplus: Instance | undefined;
            if (old.length) {
                const victim = this.leastValuable(old);
                const spare = !victim.ready || this.readyOf(app.name) - 1 >= floorOf(app);
                if (spare && all.length >= app.replicas) surplus = victim;
                if (current.some((i) => i.phase === 'CrashLoop' && i.restarts >= 2)) {
                    p.note(
                        `stalled/${app.name}/${app.version}`,
                        'rollout',
                        `rollout of ${app.name} ${app.version} stalled: new instances crash. ${old.length} old ones keep serving`
                    );
                }
            } else if (all.length > app.replicas) surplus = this.leastValuable(all);
            else if (current.length === app.replicas && current.every((i) => i.ready) && app.previous) {
                p.note(`done/${app.name}/${app.version}`, 'rollout', `${app.name} ${app.version} is fully rolled out`);
            }
            if (surplus)
                propose(`trim:${surplus.name}:${this.revision >> 3}`, {
                    t: 'inst-drop',
                    name: surplus.name,
                    planned: true
                });
        }
    };

    /** Empty a draining machine, one instance at a time, as budgets allow. */
    private drain = (p: Planning, propose: (id: string, data: FleetEntry) => void) => {
        for (const [id, worker] of p.workers) {
            if (!worker.draining) continue;
            const here = [...this.instances.values()].filter((i) => i.node === id);
            if (!here.length) {
                p.note(`drained/${id}/${this.revision >> 4}`, 'schedule', `${id} is drained`);
                continue;
            }
            const movable = here.find((i) => {
                const app = this.apps.find(i.app)!;
                // wait for earlier replacements before taking another
                const settled = this.of(app.name).every((o) => o.ready || o.node === id);
                return settled && (!i.ready || this.readyOf(app.name) - 1 >= floorOf(app));
            });
            if (!movable) {
                p.note(`waiting/${id}/${this.revision >> 4}`, 'schedule', `drain of ${id} waits: a disruption budget has no room yet`);
                continue;
            }
            p.note(`move/${movable.name}`, 'schedule', `draining ${id}: evicting ${movable.name}`);
            propose(`drain:${movable.name}:${this.revision >> 3}`, {
                t: 'inst-drop',
                name: movable.name,
                planned: true
            });
        }
    };

    /** Track load: out at once, back in only once it has stayed low. */
    private autoscale = (p: Planning, propose: (id: string, data: FleetEntry) => void) => {
        for (const app of this.apps.values()) {
            if (!app.autoscale) continue;
            const { min, max } = app.autoscale;
            const load = p.load.get(app.name);
            const wanted = Math.max(min, Math.min(max, Math.ceil(load / FLEET.targetLoad)));
            if (wanted >= app.replicas) this.low.delete(app.name);
            else if (!this.low.has(app.name)) this.low.set(app.name, p.now);
            const shrink = wanted < app.replicas && p.now - this.low.get(app.name) >= FLEET.scaleDownAfter;
            if (wanted > app.replicas || shrink) {
                p.note(`scale/${app.name}/${app.replicas}>${wanted}`, 'schedule', `autoscaler: ${app.name} ${app.replicas} → ${wanted} for ${Math.round(load)} req/s`);
                propose(`scale:${app.name}:${wanted}:${this.revision >> 4}`, {
                    t: 'app-scale',
                    app: app.name,
                    replicas: wanted
                });
            }
        }
    };

    /** Place waiting instances: filter to machines that can take them, then prefer spread. */
    private schedule = (p: Planning, propose: (id: string, data: FleetEntry) => void) => {
        const used = new Map([...p.workers.keys()].map((n) => [n, this.cpuUsed(n)]));
        const placed = new Tally();
        const key = (node: string, app: string) => `${node}/${app}`;
        for (const i of this.instances.values()) if (i.node) placed.add(key(i.node, i.app));
        let unplaced = 0;
        for (const i of this.instances.values()) {
            if (i.node) continue;
            const { cpu } = this.apps.find(i.app)!;
            const fits = [...p.workers].filter(([id, w]) => w.ready && !w.cordoned && p.silence(id) < 5000 && used.get(id)! + cpu <= NODE_CPU).map(([id]) => id);
            if (!fits.length) {
                unplaced++;
                continue;
            }
            const score = (id: string) => placed.get(key(id, i.app)) * 100 + used.get(id)!;
            const best = fits.sort((a, b) => score(a) - score(b) || a.localeCompare(b))[0];
            used.set(best, used.get(best)! + cpu);
            placed.add(key(best, i.app));
            propose(`bind:${i.name}:${best}:${this.revision >> 3}`, {
                t: 'inst-bind',
                name: i.name,
                node: best
            });
        }
        if (unplaced) p.note(`pending/${Math.floor(p.now / 15_000)}`, 'schedule', `${unplaced} instance(s) stay Pending: no ready machine has room`);
    };
}
