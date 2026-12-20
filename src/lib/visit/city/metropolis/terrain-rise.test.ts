import { describe, expect, it } from 'vitest';
import { CELL, Kind } from '#lib/engine/voxels/lattice/lattice';
import { RISE_HEARD, RiseThrottle, riseEvents, type Tile } from '#lib/visit/city/metropolis/build/terrain';

const tiles = (n: number): Tile[] =>
    Array.from({ length: n }, (_, i) => ({
        cell: { at: [i * 10, 0, 0], along: 0, seed: 0.3, kind: Kind.Road },
        d: i * CELL
    }));
const rises = (n: number, up: number[]) => {
    const a = new Float32Array(n);
    for (const i of up) a[i] = 0.6;
    return a;
};

describe('riseEvents', () => {
    it('tells the crossing nearest the visitor, with its distance', () => {
        const t = tiles(10);
        const e = riseEvents('w', t, new Float32Array(10), rises(10, [3, 4]), [40, 0, 0]);
        expect(e).toMatchObject({ way: 'w', distance: 0, at: [40, 0] });
    });
    it('is silent for a far crossing, no crossing, or a way already risen on arrival', () => {
        const t = tiles(10);
        expect(riseEvents('w', t, new Float32Array(10), rises(10, [9]), [0, 0, 0])).toBeUndefined();
        expect(riseEvents('w', t, rises(10, [2]), rises(10, [2]), [20, 0, 0])).toBeUndefined();
        const all = new Float32Array(10).fill(1);
        expect(riseEvents('w', t, new Float32Array(10), all, [0, 0, 0])).toBeUndefined();
    });
});

describe('RiseThrottle', () => {
    it('lets at most four a second through', () => {
        const th = new RiseThrottle();
        let heard = 0;
        for (let i = 0; i < 60; i++) if (th.allow(1 / 60, true)) heard++;
        expect(heard).toBe(RISE_HEARD.perSecond);
        expect(th.allow(1 / 60, false)).toBe(false);
    });
});

describe('ground spray', () => {
    it('throws more where the ground has come further up, round the place it rose', async () => {
        const { groundSpray, SPLASH_COUNT } = await import('#lib/visit/city/metropolis/weather/spray');
        const low = groundSpray([100, 50], 0.5);
        const high = groundSpray([100, 50], 1);
        expect(high.count).toBe(SPLASH_COUNT);
        expect(high.count).toBeGreaterThan(low.count);
        expect(Math.abs(high.matrices[12] - 100)).toBeLessThanOrEqual(1.5);
        expect(Math.abs(high.matrices[14] - 50)).toBeLessThanOrEqual(1.5);
    });
});
