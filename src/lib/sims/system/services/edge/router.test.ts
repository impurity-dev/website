import { describe, expect, it } from 'vitest';
import { homeOf, slotOf } from '#lib/sims/system/consensus/partition';
import { Router } from './router';

describe('Router', () => {
    it('believes a key is where its slot starts, until told otherwise', () => {
        const router = new Router();

        expect(router.shardOf('k')).toBe(homeOf(slotOf('k')));
    });

    it('follows what a shard says of where the slot moved, for every key of it', () => {
        const router = new Router();
        const key = 'k';
        const other = Array.from({ length: 500 }, (_, i) => `x${i}`).find((k) => slotOf(k) === slotOf(key) && k !== key)!;
        router.moved(key, 2);

        expect(router.shardOf(key)).toBe(2);
        expect(router.shardOf(other)).toBe(2);
    });

    it('forgets what it was told on clear', () => {
        const router = new Router();
        router.moved('k', (homeOf(slotOf('k')) + 1) % 3);
        router.clear();

        expect(router.shardOf('k')).toBe(homeOf(slotOf('k')));
    });
});
