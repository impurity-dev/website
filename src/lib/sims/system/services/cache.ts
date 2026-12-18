/**
 * The cache: each machine keeps recent answers from the ledger in memory. What it is careful
 * about:
 *
 * - **A stampede.** When a hot key expires, a thousand readers must not all go to the ledger:
 *   the first asks, the rest wait on its answer (one flight per key).
 * - **Everything expiring at once.** Each entry's lifetime is jittered.
 * - **The ledger being unreachable.** An expired entry is better than an error for a read:
 *   it is served, marked as stale, while the ledger is tried again.
 * - **Dying with its memory.** Nothing here is the only copy.
 */
import { construct, type Make } from '#lib/core/make';
import { Registry } from '#lib/core/registry';
import type { Env } from '#lib/sims/system/env';
import { ledgerMembers } from '#lib/sims/system/directory';
import type { Vv } from '#lib/sims/system/merge';
import type { Message } from '#lib/sims/system/messages';
import type { Actor, Context } from '#lib/sims/system/cluster';
import { Calls } from './calls';
import { Router } from './router';

export const CACHE = { ttl: 5000, jitter: 0.4, ask: 350, tries: 4 } as const;

/** How long a read counts for, to halve, when telling which key is taking the reads. */
export const HEAT_HALF_LIFE = 4000;

type Entry = { value: string; vv: Vv | undefined; expires: number };
type Flight = {
    key: string;
    tries: number;
    waiters: { from: string; id: string }[];
    /** Followed under this name, if the request that began it is being followed. */
    trace?: string;
};

export type CacheProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    self: string;
    env: Env;
};

export class Cache implements Actor<Message> {
    protected readonly make: Make;
    readonly entries = new Registry<Entry>({ what: 'entry' });
    private readonly flights = new Registry<Flight>({ what: 'flight' });
    private readonly asked = new Calls<string>();
    private readonly hints = new Map<number, string>();
    private readonly router: InstanceType<typeof Router>;
    /** Reads each key has taken lately, each fading with `HEAT_HALF_LIFE`. */
    private readonly heat = new Registry<{ n: number; at: number }>({ what: 'key' });
    private n = 0;

    readonly self: string;
    private readonly env: Env;

    constructor(props: CacheProps) {
        this.make = props.make ?? construct;
        this.router = this.make(Router);
        const { self, env } = props;
        this.self = self;
        this.env = env;
    }

    restart = () => {
        this.entries.clear();
        this.flights.clear();
        this.asked.clear();
        this.hints.clear();
        this.router.clear();
        this.heat.clear();
    };

    /** The key taking the most reads, its share of all lately, and how many that is in all. */
    hottest = (now: number): { key: string | undefined; share: number; total: number } => {
        let [key, top, total] = [undefined as string | undefined, 0, 0];
        for (const [k, h] of this.heat) {
            const n = h.n * 0.5 ** ((now - h.at) / HEAT_HALF_LIFE);
            total += n;
            if (n > top) [key, top] = [k, n];
        }
        return { key, share: total ? top / total : 0, total };
    };

    private warm = (key: string, now: number) => {
        const h = this.heat.find(key);
        const n = h ? h.n * 0.5 ** ((now - h.at) / HEAT_HALF_LIFE) : 0;
        this.heat.put(key, { n: n + 1, at: now });
    };

    tick = (ctx: Context<Message>) => {
        for (const [call, key] of this.asked.expired(ctx.now)) {
            const flight = this.flights.find(key);
            if (!flight || !call.startsWith(`${this.self}/`)) continue;
            // no answer: the leader may have moved, or be gone
            this.hints.delete(this.router.shardOf(key));
            this.again(ctx, flight);
        }
    };

    receive = (ctx: Context<Message>, from: string, message: Message) => {
        if (message.type === 'invalidate') {
            this.entries.delete(message.key);
            return;
        }
        if (message.type === 'req' && message.op.kind === 'read') {
            const { key } = message.op;
            this.warm(key, ctx.now);
            const held = this.entries.find(key);
            if (held && held.expires > ctx.now) {
                this.env.metrics.cacheHits++;
                ctx.send(from, {
                    type: 'res',
                    id: message.id,
                    ok: true,
                    value: held.value,
                    vv: held.vv
                });
                return;
            }
            this.env.metrics.cacheMisses++;
            const waiter = { from, id: message.id };
            const flight = this.flights.find(key);
            if (flight) {
                this.env.metrics.coalesced++;
                flight.waiters.push(waiter);
                return;
            }
            const started: Flight = { key, tries: 0, waiters: [waiter], trace: message.trace };
            this.flights.put(key, started);
            this.ask(ctx, started);
            return;
        }
        if (message.type === 'res') this.answered(ctx, message);
    };

    private ask = (ctx: Context<Message>, flight: Flight) => {
        const members = ledgerMembers(this.router.shardOf(flight.key));
        const to = this.hints.get(this.router.shardOf(flight.key)) ?? members[flight.tries % members.length];
        const id = `${this.self}/${this.n++}`;
        this.asked.add(id, flight.key, ctx.now + CACHE.ask);
        ctx.send(to, {
            type: 'req',
            id,
            op: { kind: 'read', key: flight.key },
            priority: 'normal',
            deadline: ctx.now + 1000,
            client: this.self,
            trace: flight.trace
        });
    };

    private again = (ctx: Context<Message>, flight: Flight) => {
        flight.tries++;
        if (flight.tries >= CACHE.tries) return this.give(ctx, flight);
        this.ask(ctx, flight);
    };

    private answered = (ctx: Context<Message>, m: Extract<Message, { type: 'res' }>) => {
        const key = this.asked.take(m.id);
        const flight = key ? this.flights.find(key) : undefined;
        if (!key || !flight) return;
        if (!m.ok) {
            if (m.error === 'moved' && m.shard !== undefined) this.router.moved(key, m.shard);
            if (m.leader) this.hints.set(this.router.shardOf(key), m.leader);
            else this.hints.delete(this.router.shardOf(key));
            this.again(ctx, flight);
            return;
        }
        const life = CACHE.ttl * (1 - CACHE.jitter / 2 + ctx.random() * CACHE.jitter);
        this.entries.put(key, { value: m.value ?? '', vv: m.vv, expires: ctx.now + life });
        this.flights.delete(key);
        for (const w of flight.waiters) ctx.send(w.from, { type: 'res', id: w.id, ok: true, value: m.value ?? '', vv: m.vv });
    };

    /** The ledger could not be reached: an old answer if there is one, else the truth. */
    private give = (ctx: Context<Message>, flight: Flight) => {
        this.flights.delete(flight.key);
        const old = this.entries.find(flight.key);
        for (const w of flight.waiters) {
            if (old) {
                this.env.metrics.staleServed++;
                ctx.send(w.from, {
                    type: 'res',
                    id: w.id,
                    ok: true,
                    value: old.value,
                    vv: old.vv,
                    stale: true
                });
            } else ctx.send(w.from, { type: 'res', id: w.id, ok: false, error: 'unavailable' });
        }
    };
}
