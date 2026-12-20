/**
 * Moves the event log's records, in order, to the machines that build something from them.
 * One pump holds one lease per partition (from the control plane, which runs on the
 * consensus store), reads that partition from the log, and hands each record to each target
 * one at a time, marked with its lease epoch. A target says where it needs to go on from, so
 * a target that lost its memory is simply taught the log again from the start (replay) (it is
 * asked where it has got to now and then, even when there is nothing to hand over), and
 * a target refuses anything from an epoch that has passed (fencing).
 *
 * A record the pump cannot hand over is not lost: the log keeps it. A record that is
 * malformed is tried a few times with a growing wait, then set aside as a dead letter, so one
 * bad record cannot stop all the good ones behind it.
 */
import { Registry } from '#lib/core/lifecycle/registry';
import { Tally } from '#lib/core/data/tally';
import type { Env } from '#lib/sims/system/env';
import { idsOf } from '#lib/sims/system/directory';
import type { LogRecord, Message } from '#lib/sims/system/messages';
import { PARTITIONS } from '#lib/sims/system/consensus/partition';
import type { Actor, Context } from '#lib/sims/system/cluster';
import { LEASE_TTL } from '#lib/sims/system/services/fleet/control';

const PUMP = {
    /** How long before the lease runs out that the pump stops acting on it. */
    margin: 600,
    renewEvery: 1000,
    fetchEvery: 150,
    resend: 400,
    window: 24,
    batch: 16,
    attempts: 3,
    backoff: 350,
    /** With nothing to hand over, how often a target is asked where it has got to. */
    probe: 2000
} as const;

export type PumpConfig = {
    /** Lease name for each partition: `${prefix}-${p}`. */
    prefix: string;
    targets: readonly string[];
    /** The message that hands a record to a target. */
    hand: (records: LogRecord[], partition: number, epoch: number, holder: string) => Message;
    /** Preferred partitions, taken straight away; the others only after a grace. */
    prefers: readonly number[];
};

type Held = { epoch: number; until: number };
type Fetch = { at: number; due: number };

export type PumpProps = {
    self: string;
    config: PumpConfig;
    env: Env;
};

export class Pump implements Actor<Message> {
    private readonly held = new Map<number, Held>();
    private readonly asking = new Map<number, number>();
    private readonly cursor = new Tally();
    private readonly sent = new Tally();
    private readonly probed = new Tally();
    private readonly window = new Map<number, Map<number, LogRecord>>();
    private readonly fetched = new Map<number, Fetch>();
    private readonly tries = new Registry<{ n: number; retryAt: number }>({ what: 'retry' });
    /** Set aside as malformed. */
    readonly deadLetters: LogRecord[] = [];
    private controlHint: string | undefined;
    private bootedAt = 0;
    private n = 0;
    private lastAsk = -Infinity;

    readonly self: string;
    private readonly config: PumpConfig;
    private readonly env: Env;

    constructor(props: PumpProps) {
        const { self, config, env } = props;
        this.self = self;
        this.config = config;
        this.env = env;
    }

    restart = (ctx: Context<Message>) => {
        this.held.clear();
        this.asking.clear();
        this.cursor.clear();
        this.sent.clear();
        this.probed.clear();
        this.window.clear();
        this.fetched.clear();
        this.tries.clear();
        this.deadLetters.length = 0;
        this.bootedAt = ctx.now;
    };

    /** The partitions this pump is currently allowed to move. */
    holds = (now: number) => [...this.held].filter(([, h]) => h.until > now).map(([p]) => p);

    epochOf = (partition: number) => this.held.get(partition)?.epoch;

    tick = (ctx: Context<Message>) => {
        if (ctx.now - this.lastAsk >= PUMP.renewEvery) {
            this.lastAsk = ctx.now;
            for (let p = 0; p < PARTITIONS; p++) this.ask(ctx, p);
        }
        for (const p of this.holds(ctx.now)) this.move(ctx, p);
    };

    private ask = (ctx: Context<Message>, p: number) => {
        const wanted = this.config.prefers.includes(p) || ctx.now - this.bootedAt >= 2 * LEASE_TTL + 1000;
        if (!wanted) return;
        const control = idsOf('control');
        const to = this.controlHint ?? control[this.n++ % control.length];
        this.asking.set(p, ctx.now);
        ctx.send(to, { type: 'lease?', name: `${this.config.prefix}-${p}`, who: this.self });
    };

    receive = (ctx: Context<Message>, from: string, message: Message) => {
        if (message.type === 'lease') return this.leased(ctx, message);
        if (message.type === 'records') return this.fetchedRecords(message);
        if (message.type === 'applied' || message.type === 'shipped') this.acked(ctx, from, message);
    };

    private leased = (ctx: Context<Message>, m: Extract<Message, { type: 'lease' }>) => {
        const p = Number(m.name.slice(this.config.prefix.length + 1));
        if (!m.name.startsWith(`${this.config.prefix}-`) || Number.isNaN(p)) return;
        if (m.leader) this.controlHint = m.leader;
        else if (!m.granted && !m.holder) this.controlHint = undefined;
        if (!m.granted) {
            // someone else holds it, or the control machine was not the leader
            if (m.holder && m.holder !== this.self) this.held.delete(p);
            return;
        }
        const asked = this.asking.get(p) ?? ctx.now;
        const before = this.held.get(p);
        this.held.set(p, { epoch: m.epoch, until: asked + LEASE_TTL - PUMP.margin });
        if (!before || before.epoch !== m.epoch) {
            // a new term of office: nothing assumed about where the targets have got to
            for (const key of [...this.cursor.names()]) if (key.endsWith(`/${p}`)) this.cursor.delete(key);
        }
    };

    private fetchedRecords = (m: Extract<Message, { type: 'records' }>) => {
        const fetch = this.fetched.get(m.partition);
        if (!fetch) return;
        // keep the time of this fetch, so the next waits its turn
        this.fetched.set(m.partition, { at: fetch.at, due: 0 });
        this.logHint = m.leader;
        if (m.end < 0) return;
        const window = this.window.get(m.partition) ?? new Map<number, LogRecord>();
        for (const r of m.records) window.set(r.offset, r);
        this.window.set(m.partition, window);
    };

    private logHint: string | undefined;

    private acked = (ctx: Context<Message>, from: string, m: Extract<Message, { type: 'applied' | 'shipped' }>) => {
        const key = `${from}/${m.partition}`;
        this.sent.delete(key);
        this.cursor.set(key, m.next);
    };

    /** The lowest offset any target still needs. */
    private low = (p: number) => Math.min(...this.config.targets.map((t) => this.cursor.get(`${t}/${p}`)));

    private move = (ctx: Context<Message>, p: number) => {
        const held = this.held.get(p)!;
        const window = this.window.get(p) ?? new Map<number, LogRecord>();
        this.window.set(p, window);
        // forget what every target has passed
        const low = this.low(p);
        for (const offset of window.keys()) if (offset < low) window.delete(offset);
        // read on from the first record the window lacks, at a steady pace
        let missing = low;
        while (window.has(missing)) missing++;
        const fetch = this.fetched.get(p);
        if (fetch && ctx.now >= fetch.due) this.fetched.delete(p);
        if (missing < low + PUMP.window && !this.fetched.has(p) && ctx.now - (fetch?.at ?? -Infinity) >= PUMP.fetchEvery) {
            this.fetched.set(p, { at: ctx.now, due: ctx.now + 500 });
            const log = idsOf('log');
            ctx.send(this.logHint ?? log[this.n++ % log.length], {
                type: 'fetch',
                partition: p,
                offset: missing
            });
        }
        for (const target of this.config.targets) this.hand(ctx, p, target, held, window);
    };

    private hand = (ctx: Context<Message>, p: number, target: string, held: Held, window: Map<number, LogRecord>) => {
        const key = `${target}/${p}`;
        const sentAt = this.sent.find(key);
        if (sentAt !== undefined && ctx.now - sentAt < PUMP.resend) return;
        const at = this.cursor.get(key);
        const batch: LogRecord[] = [];
        for (let offset = at; batch.length < PUMP.batch; offset++) {
            const record = window.get(offset);
            if (!record) break;
            if (record.event.poison && !this.env.fixed && !this.setAside(ctx, p, record)) break;
            batch.push(record);
        }
        if (!batch.length) {
            // nothing to give: ask anyway now and then, for a target may have lost its place
            if (ctx.now - this.probed.get(key, -Infinity) < PUMP.probe) return;
            this.probed.set(key, ctx.now);
            ctx.send(target, this.config.hand([], p, held.epoch, this.self));
            return;
        }
        this.sent.set(key, ctx.now);
        ctx.send(target, this.config.hand(batch, p, held.epoch, this.self));
    };

    /** A malformed record: false while it is still being retried, true once it is a dead letter. */
    private setAside = (ctx: Context<Message>, p: number, record: LogRecord) => {
        if (this.deadLetters.some((d) => d.event.id === record.event.id)) return true;
        const id = `${p}/${record.offset}`;
        const t = this.tries.find(id) ?? { n: 0, retryAt: ctx.now };
        if (t.n >= PUMP.attempts) {
            this.deadLetters.push(record);
            this.env.metrics.deadLettered++;
            ctx.log('data', `${this.self} set ${record.event.id} aside as a dead letter after ${t.n} tries`);
            return true;
        }
        // retried with a growing wait
        if (ctx.now >= t.retryAt) this.tries.put(id, { n: t.n + 1, retryAt: ctx.now + PUMP.backoff * 2 ** t.n });
        return false;
    };
}
