import { describe, expect, it } from 'vitest';
import { Material } from '#lib/engine/voxels/town';
import { RISING, STALK, WAIT, risingMovers, tentacleOf } from './rising';

describe('what comes up out of the chasm', () => {
    const movers = risingMovers();

    it('is only tentacles ending in an eye or a mouth: nothing else is made', () => {
        expect(movers.length).toBeGreaterThanOrEqual(RISING.each * 3);
        const allowed = new Set<number>([Material.Tendril, Material.Gum, Material.Eye, Material.Tooth]);
        for (const mover of movers) {
            expect(mover.parts.every((p) => allowed.has(p.material))).toBe(true);
            expect(mover.parts.filter((p) => p.material === Material.Tendril).length).toBe(RISING.segments);
            const ends = mover.parts.filter((p) => p.material === Material.Eye || p.material === Material.Tooth);
            expect(ends.length).toBeGreaterThan(0);
        }
        expect(movers.some((m) => m.parts.some((p) => p.material === Material.Eye))).toBe(true);
        expect(movers.some((m) => m.parts.some((p) => p.material === Material.Tooth))).toBe(true);
    });

    it('is big: a tentacle many times a person’s height, rising from far below the floor and sinking again', () => {
        const tall = tentacleOf(0.3, false);
        expect(Math.max(...tall.map((p) => p.at[1]))).toBeGreaterThan(90);
        for (const { way } of movers) {
            expect(way[0][1]).toBeLessThan(way[1][1]);
            expect(way[2]).toEqual(way[0]);
            expect(way[1][1] - way[0][1]).toBeGreaterThan(100);
        }
    });

    it('waits far below: its crest at the bottom of a canyon, and comes up over the street', () => {
        expect(WAIT.low + STALK).toBeCloseTo(-RISING.deep);
        expect(WAIT.high + STALK).toBeCloseTo(RISING.crest);
        expect(RISING.deep).toBeGreaterThanOrEqual(120);
    });
});
