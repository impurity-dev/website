/** What every machine of the city shares for keeping score: not state they act on. */
import type { AppName } from './services/fleet';
import { construct, type Make } from '#lib/core/make';
import { Tally } from '#lib/core/tally';
import { Registry } from '#lib/core/registry';
import type { Write } from './merge';
import type { Priority } from './messages';
import { Safety } from './safety';

/** One request, from the client's side. */
export type Outcome = {
    id: string;
    priority: Priority;
    kind: 'read' | 'write';
    ok: boolean;
    error?: string;
    stale: boolean;
    ms: number;
    at: number;
};

export class Metrics {
    /** Finished requests in the last window, newest last. */
    recent: Outcome[] = [];
    served = 0;
    failed = 0;
    shed: Record<Priority, number> = { critical: 0, normal: 0, bulk: 0 };
    limited = 0;
    stale = 0;
    retries = 0;
    /** Writes made again for a repeat of the same request, which changed nothing. */
    dedupedWrites = 0;
    breakerOpened = 0;
    duplicatesAtLog = 0;
    deadLettered = 0;
    cacheHits = 0;
    cacheMisses = 0;
    /** Reads that joined one already on its way to the ledger. */
    coalesced = 0;
    staleServed = 0;
    /** Instances the agents restarted. */
    restarts = 0;

    static readonly WINDOW = 10_000;

    record = (o: Outcome) => {
        if (o.ok) this.served++;
        else this.failed++;
        if (o.stale) this.stale++;
        this.recent.push(o);
    };

    trim = (now: number) => {
        const from = now - Metrics.WINDOW;
        const keep = this.recent.findIndex((o) => o.at >= from);
        this.recent = keep < 0 ? [] : this.recent.slice(keep);
    };

    quantile = (q: number, priority?: Priority) => {
        const ms = this.recent
            .filter((o) => o.ok && (!priority || o.priority === priority))
            .map((o) => o.ms)
            .sort((a, b) => a - b);
        return ms.length ? ms[Math.min(ms.length - 1, Math.floor(q * ms.length))] : 0;
    };

    /** Of requests finished in the window, the share that failed. */
    errorRate = (priority?: Priority) => {
        const all = this.recent.filter((o) => !priority || o.priority === priority);
        return all.length ? all.filter((o) => !o.ok).length / all.length : 0;
    };
}

/** Where one write spent its time on the way to everything built from it. */
export type Journey = {
    id: string;
    key: string;
    born: number;
    /** Taken effect in the ledger. */
    acked?: number;
    /** In the event log. */
    logged?: number;
    /** First visible in a graph store, and in the copy in the other region. */
    graph?: number;
    mirror?: number;
};
export type Stage = 'acked' | 'logged' | 'graph' | 'mirror';

/** The recent writes, followed. */
export class Journeys {
    private readonly all = new Registry<Journey>({ what: 'journey' });
    static readonly KEEP = 600;

    born = (id: string, key: string, now: number) => {
        this.all.put(id, { id, key, born: now });
        if (this.all.size > Journeys.KEEP) this.all.delete(this.all.names().next().value!);
    };

    /** The first time a write reaches a stage counts. */
    reached = (id: string, stage: Stage, now: number) => {
        const j = this.all.find(id);
        if (j && j[stage] === undefined) j[stage] = now;
    };

    get recent() {
        return [...this.all.values()];
    }
    get = (id: string) => this.all.find(id);
}

/** Every write acknowledged to a client, to check later that none has gone missing. */
export class Audit {
    readonly acked: { id: string; key: string; write: Write }[] = [];
    private readonly ids = new Set<string>();

    record = (id: string, key: string, write: Write) => {
        if (this.ids.has(id)) return;
        this.ids.add(id);
        this.acked.push({ id, key, write });
    };
}

/** The records the environment keeps; each is handed in, or made fresh. */
export type EnvProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    safety?: Safety;
    metrics?: Metrics;
    journeys?: Journeys;
    audit?: Audit;
};

export class Env {
    protected readonly make: Make;
    /** Requests a second each app is getting: the load the autoscaler follows. */
    readonly load = new Tally<AppName>().set('web', 24).set('api', 16);
    /** Versions that crash on start, as `app/version`. */
    readonly broken = new Set<string>();
    /** What the consumers do with a malformed record: set it aside, or (once fixed) apply it. */
    fixed = false;
    /** The protections the stores keep, which can be switched off to show what each is for. */
    readonly safeguards = { idempotency: true, ordering: true };
    readonly safety: Safety;
    readonly metrics: Metrics;
    readonly journeys: Journeys;
    readonly audit: Audit;

    constructor(props: EnvProps = {}) {
        this.make = props.make ?? construct;
        this.safety = props.safety ?? this.make(Safety);
        this.metrics = props.metrics ?? this.make(Metrics);
        this.journeys = props.journeys ?? this.make(Journeys);
        this.audit = props.audit ?? this.make(Audit);
    }
}
