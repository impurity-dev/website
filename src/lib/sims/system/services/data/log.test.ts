import { describe, expect, it } from 'vitest';
import { stubContext } from '#lib/_test/sim';
import { Env } from '#lib/sims/system/env';
import { PARTITIONS } from '#lib/sims/system/consensus/partition';
import { EventLog } from './log';

const make = () => ({ log: new EventLog({ self: 'log-a', members: ['log-a', 'log-b', 'log-c'], env: new Env() }), ...stubContext('log-a') });

describe('EventLog', () => {
    it('has an empty partition for each of the log’s partitions', () => {
        const { log } = make();

        expect(log.partitions).toHaveLength(PARTITIONS);
        expect(log.partitions.every((p) => p.length === 0)).toBe(true);
    });

    it('refuses an event when it does not lead, pointing at who does', () => {
        const { log, ctx, sent } = make();
        log.receive(ctx, 'outbox-a', { type: 'produce', event: { id: 'e1', key: 'k', at: 0 } as never });

        expect(sent[0]).toMatchObject({ to: 'outbox-a', message: { type: 'res', id: 'e1', ok: false, error: 'not-leader' } });
    });

    it('answers a fetch it cannot serve with no records and the end at -1', () => {
        const { log, ctx, sent } = make();
        log.receive(ctx, 'pump-a', { type: 'fetch', partition: 1, offset: 3 });

        expect(sent[0].message).toMatchObject({ type: 'records', partition: 1, offset: 3, records: [], end: -1 });
    });

    it('forgets what it held on a restart', () => {
        const { log, ctx } = make();
        log.partitions[0].push({ offset: 0, event: {} as never });
        log.restart(ctx);

        expect(log.partitions[0]).toEqual([]);
    });
});
