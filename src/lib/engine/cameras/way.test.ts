import { describe, expect, it } from 'vitest';
import { walkToward, Way } from './way';

const way = new Way({ ids: ['a', 'b', 'c'] as const, feet: { a: [0, 1, 0], b: [30, 1, 40], c: [30, 3, 100] } });

describe('a way walked on foot', () => {
    it('measures each place along it, in order', () => {
        expect(way.distanceTo('a')).toBe(0);
        expect(way.distanceTo('b')).toBe(50);
        expect(way.distanceTo('c')).toBe(110);
        expect(way.length).toBe(110);
    });

    it('says where the feet are anywhere along it, and which way it runs there', () => {
        expect(way.pointOn(25)).toEqual({ at: [15, 1, 20], heading: [0.6, 0.8] });
        expect(way.pointOn(80)).toEqual({ at: [30, 2, 70], heading: [0, 1] });
        // never off either end
        expect(way.pointOn(-5).at).toEqual([0, 1, 0]);
        expect(way.pointOn(500).at).toEqual([30, 3, 100]);
    });

    it('is walked at a pace, never further than asked, either way', () => {
        const there = way.distanceTo('b');
        let walk = { s: 0, walked: 0 };
        walk = walkToward(walk, there, 1, 20);
        expect(walk).toEqual({ s: 20, walked: 20 });
        for (let i = 0; i < 100; i++) walk = walkToward(walk, there, 1, 20);
        expect(walk.s).toBe(there);
        walk = walkToward(walk, 0, 0.5, 20);
        expect(walk.s).toBe(there - 10);
        expect(walk.walked).toBeCloseTo(there + 10);
    });
});
