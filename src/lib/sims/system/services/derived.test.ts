import { describe, expect, it } from 'vitest';
import { stubContext } from '#lib/_test/sim';
import { Env } from '#lib/sims/system/env';
import { apply } from '#lib/sims/system/merge';
import type { LogRecord, Message } from '#lib/sims/system/messages';
import { Batch, Derived } from './derived';

const record = (offset: number, id = `e${offset}`, key = 'count:a', poison = false): LogRecord => {
    const write = { kind: 'increment', node: `c${offset}`, by: 1 } as const;
    return { offset, event: { id, key, write, datum: apply(undefined, write), at: 0, poison } };
};
const apply_ = (records: LogRecord[], epoch = 1): Message => ({ type: 'apply', partition: 0, records, epoch, holder: 'pump-a' });
const make = () => {
    const env = new Env();
    return { env, derived: new Derived({ self: 'graph-a', env }), ...stubContext('graph-a') };
};

describe('Derived', () => {
    it('applies records in order and tells the sender where to go on from', () => {
        const { derived, ctx, sent } = make();
        derived.receive(ctx, 'pump-a', apply_([record(0), record(1)]));

        expect(derived.show('count:a')).toBe('2');
        expect(sent[0].message).toMatchObject({ type: 'applied', partition: 0, next: 2 });
    });

    it('takes each record once, however often it is offered', () => {
        const { derived, ctx } = make();
        derived.receive(ctx, 'pump-a', apply_([record(0)]));
        derived.receive(ctx, 'pump-a', apply_([record(0)]));

        expect(derived.show('count:a')).toBe('1');
        expect(derived.doubled).toBe(0);
    });

    it('takes a repeated record twice with idempotency off, which the safety check catches', () => {
        const { derived, ctx, env } = make();
        env.safeguards.idempotency = false;
        derived.receive(ctx, 'pump-a', apply_([record(0)]));
        derived.receive(ctx, 'pump-a', apply_([record(0)]));

        expect(derived.doubled).toBe(1);
        expect(env.safety.broken.has('applied-once')).toBe(true);
    });

    it('stops at a gap rather than apply a record out of order', () => {
        const { derived, ctx, sent } = make();
        derived.receive(ctx, 'pump-a', apply_([record(0), record(2)]));

        expect(derived.next.get(0)).toBe(1);
        expect(sent[0].message).toMatchObject({ next: 1 });
    });

    it('refuses work from a holder whose lease has passed on', () => {
        const { derived, ctx, sent } = make();
        derived.receive(ctx, 'pump-a', apply_([record(0)], 5));
        derived.receive(ctx, 'pump-b', apply_([record(1)], 4));

        expect(sent[1].message).toMatchObject({ type: 'applied', next: 1, fenced: true });
        expect(derived.next.get(0)).toBe(1);
    });

    it('passes over a malformed record until the consumers are fixed', () => {
        const { derived, ctx, env } = make();
        derived.receive(ctx, 'pump-a', apply_([record(0, 'p', 'count:a', true)]));
        expect(derived.show('count:a')).toBeUndefined();
        env.fixed = true;
        derived.receive(ctx, 'pump-a', apply_([record(1, 'q', 'count:a', true)]));

        expect(derived.show('count:a')).toBe('1');
    });

    it('answers a shipped record with shipped, and ignores other talk', () => {
        const { derived, ctx, sent } = make();
        derived.receive(ctx, 'pump-a', { type: 'ship', partition: 0, records: [record(0)], epoch: 1 });
        derived.receive(ctx, 'pump-a', { type: 'beat', node: 'x' });

        expect(sent).toHaveLength(1);
        expect(sent[0].message).toMatchObject({ type: 'shipped', next: 1 });
    });

    it('forgets everything on a restart, and starts again from the log’s start', () => {
        const { derived, ctx } = make();
        derived.receive(ctx, 'pump-a', apply_([record(0)]));
        derived.restart();

        expect(derived.show('count:a')).toBeUndefined();
        expect(derived.next.size).toBe(0);
    });
});

describe('Batch', () => {
    it('hands what it hears to its pump and its store', () => {
        const calls: string[] = [];
        const { ctx } = make();
        const derived = { receive: () => calls.push('derived'), restart: () => calls.push('derived-restart') };
        const pump = { receive: () => calls.push('pump'), tick: () => calls.push('tick'), restart: () => calls.push('pump-restart') };
        const batch = new Batch({ derived: derived as never, pump: pump as never });
        batch.tick(ctx);
        batch.receive(ctx, 'x', { type: 'beat', node: 'n' });
        batch.restart(ctx);

        expect(calls).toEqual(['tick', 'pump', 'derived', 'derived-restart', 'pump-restart']);
    });
});
