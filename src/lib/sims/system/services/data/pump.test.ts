import { describe, expect, it } from 'vitest';
import { stubContext } from '#lib/_test/sim';
import { Env } from '#lib/sims/system/env';
import { apply } from '#lib/sims/system/merge';
import type { LogRecord, Message } from '#lib/sims/system/messages';
import { PARTITIONS } from '#lib/sims/system/consensus/partition';
import { LEASE_TTL } from '#lib/sims/system/services/fleet/control';
import { Pump, type PumpConfig } from './pump';

const config: PumpConfig = {
    prefix: 'graph',
    targets: ['graph-a'],
    hand: (records, partition, epoch, holder) => ({ type: 'apply', partition, records, epoch, holder }),
    prefers: [0, 1, 2]
};
const record = (offset: number, poison = false): LogRecord => {
    const write = { kind: 'increment', node: `n${offset}`, by: 1 } as const;
    return { offset, event: { id: `e${offset}`, key: 'count:a', write, datum: apply(undefined, write), at: 0, poison } };
};
const make = (env = new Env()) => ({ env, pump: new Pump({ self: 'pump-a', config, env }), ...stubContext('pump-a', 0) });
const grant = (pump: Pump, ctx: ReturnType<typeof make>['ctx'], partition = 0, epoch = 1) => {
    pump.tick(ctx);
    pump.receive(ctx, 'control-a', { type: 'lease', name: `graph-${partition}`, granted: true, epoch, holder: 'pump-a' } as Message);
};
const to = (sent: { to: string; message: Message }[], type: string) => sent.filter((s) => s.message.type === type);

describe('Pump', () => {
    it('asks the control plane for a lease on each partition it prefers, under the name of the partition', () => {
        const { pump, ctx, sent } = make();
        pump.tick(ctx);

        const asks = to(sent, 'lease?');
        expect(asks).toHaveLength(PARTITIONS);
        expect(asks.map((a) => (a.message as { name: string }).name).sort()).toEqual(['graph-0', 'graph-1', 'graph-2']);
    });

    it('holds a partition only while its lease lasts, a margin short of it', () => {
        const { pump, ctx } = make();
        grant(pump, ctx);

        expect(pump.holds(0)).toContain(0);
        expect(pump.epochOf(0)).toBe(1);
        expect(pump.holds(LEASE_TTL)).not.toContain(0);
    });

    it('lets go of a partition someone else was given', () => {
        const { pump, ctx } = make();
        grant(pump, ctx);
        pump.receive(ctx, 'control-a', { type: 'lease', name: 'graph-0', granted: false, holder: 'pump-b', epoch: 2 } as Message);

        expect(pump.epochOf(0)).toBeUndefined();
    });

    it('ignores a lease for some other pump’s partitions', () => {
        const { pump, ctx } = make();
        pump.receive(ctx, 'control-a', { type: 'lease', name: 'search-0', granted: true, epoch: 1, holder: 'pump-a' } as Message);

        expect(pump.epochOf(0)).toBeUndefined();
    });

    it('reads a held partition from the log, and hands its records to each target, marked with the epoch', () => {
        const { pump, ctx, sent, at } = make();
        grant(pump, ctx, 0, 3);
        at(200);
        pump.tick(ctx);
        expect(to(sent, 'fetch')[0].message).toMatchObject({ partition: 0, offset: 0 });
        pump.receive(ctx, 'log-a', { type: 'records', partition: 0, offset: 0, records: [record(0), record(1)], end: 2 });
        at(400);
        pump.tick(ctx);

        const handed = to(sent, 'apply').find((s) => (s.message as { records: unknown[] }).records.length > 0)!;
        expect(handed.to).toBe('graph-a');
        expect(handed.message).toMatchObject({ partition: 0, epoch: 3, holder: 'pump-a' });
    });

    it('goes on from where the target says it has got to', () => {
        const { pump, ctx, sent, at } = make();
        grant(pump, ctx);
        at(200);
        pump.tick(ctx);
        pump.receive(ctx, 'log-a', { type: 'records', partition: 0, offset: 0, records: [record(0), record(1), record(2)], end: 3 });
        pump.receive(ctx, 'graph-a', { type: 'applied', partition: 0, next: 2 });
        sent.length = 0;
        at(700);
        pump.tick(ctx);

        const handed = to(sent, 'apply').find((s) => (s.message as { records: LogRecord[] }).records.length > 0)!.message as { records: LogRecord[] };
        expect(handed.records.map((r) => r.offset)).toEqual([2]);
    });

    it('asks a target where it has got to now and then, even with nothing to hand over', () => {
        const { pump, ctx, sent, at } = make();
        grant(pump, ctx);
        at(200);
        pump.tick(ctx);

        expect(to(sent, 'apply').some((s) => (s.message as { records: unknown[] }).records.length === 0)).toBe(true);
    });

    it('sets a malformed record aside as a dead letter after a few tries, so the good ones behind it go on', () => {
        const { pump, ctx, sent, at, env } = make();
        grant(pump, ctx);
        at(200);
        pump.tick(ctx);
        pump.receive(ctx, 'log-a', { type: 'records', partition: 0, offset: 0, records: [record(0, true), record(1)], end: 2 });
        for (let t = 400; t < 6000; t += 100) {
            at(t);
            pump.tick(ctx);
            if (t % 1000 === 0) pump.receive(ctx, 'control-a', { type: 'lease', name: 'graph-0', granted: true, epoch: 1, holder: 'pump-a' } as Message);
        }

        expect(pump.deadLetters.map((r) => r.event.id)).toEqual(['e0']);
        expect(env.metrics.deadLettered).toBe(1);
        const offsets = to(sent, 'apply').flatMap((s) => (s.message as { records: LogRecord[] }).records.map((r) => r.offset));
        expect(offsets).toContain(1);
    });

    it('forgets its leases and what it read on a restart', () => {
        const { pump, ctx } = make();
        grant(pump, ctx);
        pump.restart(ctx);

        expect(pump.epochOf(0)).toBeUndefined();
        expect(pump.deadLetters).toEqual([]);
    });
});
