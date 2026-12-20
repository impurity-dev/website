import { describe, expect, it } from 'vitest';
import { CELL } from '#lib/engine/voxels/lattice/lattice';
import { exposure, WATCH_GLOW, WATCH_ROOM, watchedCells, type Mark } from './exposure';

const line = (n: number): Mark[] => Array.from({ length: n }, (_, i) => ({ at: [i * 3, 4, 0], across: [0, 1] }));

describe('exposure', () => {
    it('rests with nothing watched', () => {
        expect(exposure.at).toBeUndefined();
        expect(exposure.sight).toBe('clear');
        expect(exposure.line).toEqual([]);
    });

    it('glows brighter than white in each part of the round, so that it blooms, and red to wait', () => {
        for (const glow of Object.values(WATCH_GLOW)) expect(Math.max(...glow)).toBeGreaterThan(1);
        expect(WATCH_GLOW.sweeping[0]).toBeGreaterThan(WATCH_GLOW.sweeping[1]);
        expect(WATCH_GLOW.clear[1]).toBeGreaterThan(WATCH_GLOW.clear[0]);
    });

    it('marks a stretch with a rail down each side and taller posts at the ends', () => {
        const cells = watchedCells(line(5));
        const top = Math.max(...cells.map((c) => c.at[1]));
        const tall = cells.filter((c) => c.at[1] === top);

        expect(cells.length).toBe(2 * (3 * 1 + 2 * 5));
        expect(tall.length).toBe(2 * 2);
        expect(tall.every((c) => c.at[0] < 1.5 || c.at[0] > 10.5)).toBe(true);
    });

    it('stands the rails to either side of the way, a few cells off it', () => {
        const cells = watchedCells(line(3));
        const sides = new Set(cells.map((c) => Math.sign(c.at[2])));

        expect(sides).toEqual(new Set([-1, 1]));
        expect(Math.abs(cells[0].at[2])).toBeCloseTo(CELL * 3);
    });

    it('marks nothing for no stretch, and fits its room for the longest', () => {
        expect(watchedCells([])).toEqual([]);
        expect(watchedCells(line(14)).length).toBeLessThanOrEqual(WATCH_ROOM);
    });
});
