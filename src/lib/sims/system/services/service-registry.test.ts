import { describe, expect, it } from 'vitest';
import { stubContext } from '#lib/_test/sim';
import { Env } from '#lib/sims/system/env';
import type { Message } from '#lib/sims/system/messages';
import { ServiceRegistry } from './service-registry';

const req = (id = 'q1'): Message => ({ type: 'req', id, op: { kind: 'read', key: 'profile:u1' }, priority: 'normal', deadline: 100_000, client: 'c1' });
const make = () => {
    const env = new Env();
    return { env, registry: new ServiceRegistry({ self: 'registry-a', env }), ...stubContext('registry-a') };
};

describe('ServiceRegistry', () => {
    it('asks a cache in its own zone first, under an id of its own', () => {
        const { registry, ctx, sent } = make();
        registry.receive(ctx, 'platform-a', req());

        expect(sent).toHaveLength(1);
        expect(sent[0].to).toMatch(/^cache-a/);
        expect((sent[0].message as { id: string }).id).not.toBe('q1');
    });

    it('answers the one who asked, under their id, when the cache answers', () => {
        const { registry, ctx, sent } = make();
        registry.receive(ctx, 'platform-a', req());
        const asked = (sent[0].message as { id: string }).id;
        registry.receive(ctx, 'cache-a', { type: 'res', id: asked, ok: true, value: 'v' });

        expect(sent[1]).toMatchObject({ to: 'platform-a', message: { type: 'res', id: 'q1', ok: true, value: 'v' } });
    });

    it('tries another cache when one fails or is too slow, and gives up after three', () => {
        const { registry, ctx, sent, at, env } = make();
        registry.receive(ctx, 'platform-a', req());
        for (let i = 0; i < 3; i++) {
            at(ctx.now + 1000);
            registry.tick(ctx);
        }

        expect(new Set(sent.slice(0, 3).map((s) => s.to)).size).toBeGreaterThan(1);
        expect(sent.at(-1)).toMatchObject({ to: 'platform-a', message: { ok: false, error: 'unavailable', id: 'q1' } });
        expect(env.metrics.retries).toBe(3);
    });

    it('gives up at the deadline, not after more tries', () => {
        const { registry, ctx, sent, at } = make();
        registry.receive(ctx, 'platform-a', { ...(req() as object), deadline: 500 } as Message);
        at(1000);
        registry.tick(ctx);

        expect(sent.at(-1)?.message).toMatchObject({ ok: false, error: 'unavailable' });
    });

    it('ignores an answer it did not ask for, and forgets its questions on a restart', () => {
        const { registry, ctx, sent } = make();
        registry.receive(ctx, 'cache-a', { type: 'res', id: 'unknown', ok: true });
        registry.receive(ctx, 'platform-a', req());
        registry.restart();
        const asked = (sent[0].message as { id: string }).id;
        registry.receive(ctx, 'cache-a', { type: 'res', id: asked, ok: true });

        expect(sent).toHaveLength(1);
    });
});
