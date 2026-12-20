import { describe, expect, it } from 'vitest';
import { moverAt } from '#lib/engine/voxels/figures/movers';
import { critters } from './critters';

describe('the street’s critters', () => {
    it('is two cats and ten sheets of paper blown about, the same each time', () => {
        const all = critters();

        expect(all).toHaveLength(12);
        expect(critters()).toEqual(all);
    });

    it('keeps the cats sitting and the paper moving, each on a way of its own', () => {
        const [cat, other, ...paper] = critters();

        expect(cat.speed).toBe(0);
        expect(other.speed).toBe(0);
        expect(paper.every((p) => p.speed > 0 && p.way.length >= 2)).toBe(true);
    });

    it('keeps every one of them low, near the ground', () => {
        for (const m of critters()) {
            const { at } = moverAt(m, 7);

            expect(at.every(Number.isFinite)).toBe(true);
            expect(at[1]).toBeGreaterThan(-5);
            expect(at[1]).toBeLessThan(12);
        }
    });
});
