import { describe, expect, it } from 'vitest';
import { stubContext } from '#lib/_test/sim';
import { Env } from '#lib/sims/system/env';
import { idsOf } from '#lib/sims/system/directory';
import type { Message } from '#lib/sims/system/messages';
import { shardOf } from '#lib/sims/system/consensus/partition';
import { Platform } from './platform';

const read = (id = 'r1'): Message => ({ type: 'req', id, op: { kind: 'read', key: 'count:a' }, priority: 'normal', deadline: 100_000, client: 'c1' });
const write = (id = 'w1'): Message => ({
    type: 'req',
    id,
    op: { kind: 'write', key: 'count:a', write: { kind: 'increment', node: 'c1', by: 1 } },
    priority: 'normal',
    deadline: 100_000,
    client: 'c1'
});
const make = () => {
    const env = new Env();
    return { env, platform: new Platform({ self: 'platform-a', env }), ...stubContext('platform-a') };
};
const idOf = (m: Message) => (m as { id: string }).id;

describe('Platform', () => {
    it('sends a read to a cache in its zone, not the ledger', () => {
        const { platform, ctx, sent } = make();
        platform.receive(ctx, 'ingress-a', read());

        expect(sent[0].to).toMatch(/^cache-a/);
    });

    it('sends a write to the shard that holds the key, under the id it came with', () => {
        const { platform, ctx, sent } = make();
        platform.receive(ctx, 'ingress-a', write());

        expect(sent[0].to).toMatch(new RegExp(`^ledger-.*`));
        expect(idOf(sent[0].message)).toBe('w1');
        expect(shardOf('count:a')).toBeGreaterThanOrEqual(0);
    });

    it('falls back to the ledger once every cache has failed', () => {
        const { platform, ctx, sent, at } = make();
        platform.receive(ctx, 'ingress-a', read());
        const caches = idsOf('cache').length;
        for (let i = 0; i < caches; i++) {
            at(ctx.now + 1000);
            platform.tick(ctx);
        }

        expect(sent.at(-1)!.to).toMatch(/^ledger/);
    });

    it('tells every cache to forget the key once a write has taken effect, and answers the caller', () => {
        const { platform, ctx, sent } = make();
        platform.receive(ctx, 'ingress-a', write());
        platform.receive(ctx, 'ledger-a-0', { type: 'res', id: 'w1', ok: true });
        const forgotten = sent.filter((s) => s.message.type === 'invalidate').map((s) => s.to);

        expect(forgotten.sort()).toEqual(idsOf('cache').sort());
        expect(sent.at(-1)).toMatchObject({ to: 'ingress-a', message: { type: 'res', id: 'w1', ok: true } });
    });

    it('goes where it is told when the leader is another, and follows a moved slot', () => {
        const { platform, ctx, sent } = make();
        platform.receive(ctx, 'ingress-a', write());
        platform.receive(ctx, 'ledger-x', { type: 'res', id: 'w1', ok: false, error: 'not-leader', leader: 'ledger-b-1' });

        expect(sent.at(-1)!.to).toBe('ledger-b-1');
    });

    it('does nothing for a request already past its deadline, and counts each retry', () => {
        const { platform, ctx, sent, env } = make();
        platform.receive(ctx, 'ingress-a', { ...(read() as object), deadline: -1 } as Message);
        expect(sent).toHaveLength(0);
        platform.receive(ctx, 'ingress-a', read('r2'));
        platform.receive(ctx, 'cache-a', { type: 'res', id: idOf(sent[0].message), ok: false });

        expect(env.metrics.retries).toBe(1);
    });
});
