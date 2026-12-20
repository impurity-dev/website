import { describe, expect, it } from 'vitest';
import { stubContext } from '#lib/_test/sim';
import { Env } from '#lib/sims/system/env';
import type { Message } from '#lib/sims/system/messages';
import { Cache, CACHE } from './cache';

const read = (id: string, key = 'count:a'): Message => ({ type: 'req', id, op: { kind: 'read', key }, priority: 'normal', deadline: 99_999, client: 'c' });
const make = () => {
    const env = new Env();
    return { env, cache: new Cache({ self: 'cache-a', env }), ...stubContext('cache-a', 100) };
};
const asked = (sent: { to: string; message: Message }[]) => sent.filter((s) => s.to.startsWith('ledger'));
const idOf = (m: Message) => (m as { id: string }).id;

describe('Cache', () => {
    it('misses at first, asks the ledger, remembers what it says, and then hits', () => {
        const { cache, ctx, sent, env } = make();
        cache.receive(ctx, 'platform-a', read('r1'));
        const question = asked(sent)[0];
        cache.receive(ctx, question.to, { type: 'res', id: idOf(question.message), ok: true, value: '7' });
        cache.receive(ctx, 'platform-a', read('r2'));

        expect(env.metrics.cacheMisses).toBe(1);
        expect(env.metrics.cacheHits).toBe(1);
        expect(sent.filter((s) => s.to === 'platform-a').map((s) => s.message)).toMatchObject([
            { id: 'r1', value: '7' },
            { id: 'r2', value: '7' }
        ]);
    });

    it('lets one question go to the ledger however many wait on it', () => {
        const { cache, ctx, sent, env } = make();
        for (let i = 0; i < 5; i++) cache.receive(ctx, 'platform-a', read(`r${i}`));

        expect(asked(sent)).toHaveLength(1);
        expect(env.metrics.coalesced).toBe(4);
        const q = asked(sent)[0];
        cache.receive(ctx, q.to, { type: 'res', id: idOf(q.message), ok: true, value: '1' });
        expect(sent.filter((s) => s.to === 'platform-a')).toHaveLength(5);
    });

    it('gives each entry a lifetime near the ttl, jittered', () => {
        const lives = new Set<number>();
        for (const seed of [0.1, 0.5, 0.9]) {
            const { cache, ctx, sent } = make();
            ctx.random = () => seed;
            cache.receive(ctx, 'p', read('r'));
            const q = asked(sent)[0];
            cache.receive(ctx, q.to, { type: 'res', id: idOf(q.message), ok: true, value: '1' });
            const life = cache.entries.find('count:a')!.expires - ctx.now;
            lives.add(life);

            expect(life).toBeGreaterThanOrEqual(CACHE.ttl * (1 - CACHE.jitter / 2));
            expect(life).toBeLessThanOrEqual(CACHE.ttl * (1 + CACHE.jitter / 2));
        }
        expect(lives.size).toBe(3);
    });

    it('forgets a key it is told to invalidate', () => {
        const { cache, ctx, sent } = make();
        cache.receive(ctx, 'p', read('r'));
        const q = asked(sent)[0];
        cache.receive(ctx, q.to, { type: 'res', id: idOf(q.message), ok: true, value: '1' });
        cache.receive(ctx, 'ledger-a-0', { type: 'invalidate', key: 'count:a' });

        expect(cache.entries.has('count:a')).toBe(false);
    });

    it('serves an old answer, marked stale, when the ledger cannot be reached, else an error', () => {
        const { cache, ctx, sent, at, env } = make();
        cache.receive(ctx, 'p', read('r1'));
        const q = asked(sent)[0];
        cache.receive(ctx, q.to, { type: 'res', id: idOf(q.message), ok: true, value: 'old' });
        at(ctx.now + CACHE.ttl * 2);
        cache.receive(ctx, 'p', read('r2'));
        for (let i = 0; i < CACHE.tries; i++) {
            at(ctx.now + CACHE.ask);
            cache.tick(ctx);
        }

        expect(sent.at(-1)!.message).toMatchObject({ id: 'r2', ok: true, value: 'old', stale: true });
        expect(env.metrics.staleServed).toBe(1);

        const fresh = make();
        fresh.cache.receive(fresh.ctx, 'p', read('r3'));
        for (let i = 0; i < CACHE.tries; i++) {
            fresh.at(fresh.ctx.now + CACHE.ask);
            fresh.cache.tick(fresh.ctx);
        }
        expect(fresh.sent.at(-1)!.message).toMatchObject({ id: 'r3', ok: false, error: 'unavailable' });
    });

    it('follows a hint to the leader when the ledger says it is another', () => {
        const { cache, ctx, sent } = make();
        cache.receive(ctx, 'p', read('r'));
        const q = asked(sent)[0];
        cache.receive(ctx, q.to, { type: 'res', id: idOf(q.message), ok: false, error: 'not-leader', leader: 'ledger-c-2' });

        expect(asked(sent).at(-1)!.to).toBe('ledger-c-2');
    });

    it('says which key takes the most reads, fading as time passes', () => {
        const { cache, ctx } = make();
        for (let i = 0; i < 6; i++) cache.receive(ctx, 'p', read(`h${i}`, 'count:hot'));
        cache.receive(ctx, 'p', read('c', 'count:b'));
        const now = cache.hottest(ctx.now);

        expect(now.key).toBe('count:hot');
        expect(now.share).toBeGreaterThan(0.8);
        expect(cache.hottest(ctx.now + 60_000).total).toBeLessThan(now.total / 100);
    });

    it('forgets everything on a restart', () => {
        const { cache, ctx } = make();
        cache.receive(ctx, 'p', read('r'));
        cache.restart();

        expect(cache.hottest(ctx.now).total).toBe(0);
    });
});
