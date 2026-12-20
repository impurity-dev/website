/**
 * What is built from the log, and could be built again: the graph, the search index, the
 * nightly batch, and the mirror in the other region. Each applies a partition's records in
 * order, once each, and never trusts a handler that has lost its lease: it remembers the
 * highest epoch it has seen for the partition and refuses lower ones. It keeps its place
 * only in memory: lose it, and the next record it is offered tells the sender where to start
 * again.
 */
import { Tally } from '#lib/core/data/tally';
import { Registry } from '#lib/core/lifecycle/registry';
import type { Env } from '#lib/sims/system/env';
import { compareStamps } from '#lib/sims/system/clock';
import { merge, read, type Datum } from '#lib/sims/system/merge';
import type { LogRecord, Message } from '#lib/sims/system/messages';
import type { Actor, Context } from '#lib/sims/system/cluster';
import type { Pump } from './pump';
import { MACHINES } from '#lib/sims/topology';

export type DerivedProps = {
    self: string;
    env: Env;
};

export class Derived implements Actor<Message> {
    readonly facts = new Registry<Datum>({ what: 'fact' });
    /** The offset each partition goes on from. */
    readonly next = new Map<number, number>();
    private readonly fence = new Map<number, number>();
    /** How many times each fact has taken effect here. */
    readonly effects = new Tally();

    readonly self: string;
    private readonly env: Env;

    constructor(props: DerivedProps) {
        const { self, env } = props;
        this.self = self;
        this.env = env;
    }

    restart = () => {
        this.facts.clear();
        this.next.clear();
        this.fence.clear();
        this.effects.clear();
    };

    /** What a key reads as here. */
    show = (key: string) => {
        const held = this.facts.find(key);
        return held ? read(held) : undefined;
    };

    receive = (ctx: Context<Message>, from: string, message: Message) => {
        if (message.type !== 'apply' && message.type !== 'ship') return;
        const { partition, records, epoch } = message;
        const reply = (next: number, fenced?: boolean) =>
            ctx.send(from, message.type === 'apply' ? { type: 'applied', partition, next, fenced } : { type: 'shipped', partition, next });
        const fence = this.fence.get(partition) ?? 0;
        // work from a holder whose lease has passed on is refused
        if (epoch < fence) return reply(this.next.get(partition) ?? 0, true);
        this.fence.set(partition, epoch);
        let next = this.next.get(partition) ?? 0;
        for (const record of records) {
            if (record.offset < next) {
                // offered again: with the protection off it takes effect again, the harm it does
                if (!this.env.safeguards.idempotency) this.take(record, ctx.now);
                continue;
            }
            // only the next record in the log's order, never one that leaves a gap
            if (record.offset !== next) break;
            this.take(record, ctx.now);
            this.env.safety.check('in-order', record.offset === next, () => `${this.self} applied offset ${record.offset} of partition ${partition} when it needed ${next}`);
            this.env.safety.check('stale-fenced', epoch >= (this.fence.get(partition) ?? 0), () => `${this.self} applied a record from epoch ${epoch} of partition ${partition}`);
            next++;
        }
        this.next.set(partition, next);
        reply(next);
    };

    /** How many facts have taken effect more than once here. */
    get doubled() {
        return [...this.effects.values()].filter((n) => n > 1).length;
    }

    private take = ({ event }: LogRecord, now: number) => {
        // a malformed fact is passed over, not applied (until the consumers are fixed)
        if (event.poison && !this.env.fixed) return;
        const n = this.effects.add(event.id);
        this.env.safety.check('applied-once', n === 1, () => `${this.self} applied ${event.id} ${n} times`);
        const held = this.facts.find(event.key);
        // merged, not replayed: the same answer in any order, however often it arrives. With
        // ordering off a reading simply replaces what is held, whichever is newer.
        const replace = !this.env.safeguards.ordering && event.datum.kind === 'register';
        const next = held && !replace ? merge(held, event.datum) : event.datum;
        this.facts.put(event.key, next);
        if (held?.kind === 'register' && next.kind === 'register')
            this.env.safety.check('monotonic', compareStamps(next.stamp, held.stamp) >= 0, () => `${this.self}: ${event.key} went back to an older reading`);
        const service = MACHINES.find((m) => m.id === this.self)?.service;
        if (service === 'graph' || service === 'mirror') this.env.journeys.reached(event.id, service, now);
    };
}

export type BatchProps = {
    derived: Derived;
    pump: Pump;
};

/**
 * The nightly batch reads the log for itself rather than being handed it: a derived store
 * with its own pump, whose only target is the machine itself.
 */
export class Batch implements Actor<Message> {
    readonly derived: Derived;
    readonly pump: Pump;

    constructor(props: BatchProps) {
        const { derived, pump } = props;
        this.derived = derived;
        this.pump = pump;
    }

    restart = (ctx: Context<Message>) => {
        this.derived.restart();
        this.pump.restart(ctx);
    };
    tick = (ctx: Context<Message>) => this.pump.tick(ctx);
    receive = (ctx: Context<Message>, from: string, message: Message) => {
        this.pump.receive(ctx, from, message);
        this.derived.receive(ctx, from, message);
    };
}
