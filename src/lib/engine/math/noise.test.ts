import { describe, expect, it } from 'vitest';
import { latticeHash, tileableFbm, tileableValueNoise } from './noise';

describe('latticeHash', () => {
    it('is deterministic, in [0, 1), and varies with inputs and seed', () => {
        expect(latticeHash(3, 4, 1)).toBe(latticeHash(3, 4, 1));
        expect(latticeHash(3, 4, 1)).not.toBe(latticeHash(4, 3, 1));
        expect(latticeHash(3, 4, 1)).not.toBe(latticeHash(3, 4, 2));
        for (let i = -50; i < 50; i++) {
            const h = latticeHash(i, i * 7, 3);
            expect(h).toBeGreaterThanOrEqual(0);
            expect(h).toBeLessThan(1);
        }
    });
});

describe('tileableValueNoise', () => {
    it('matches lattice values at integer points', () => {
        expect(tileableValueNoise(2, 3, 8, 5)).toBe(latticeHash(2, 3, 5));
    });

    it('repeats every period on both axes', () => {
        for (const [x, z] of [
            [0.3, 0.7],
            [2.5, 5.25],
            [7.9, 1.1]
        ]) {
            expect(tileableValueNoise(x + 8, z, 8)).toBeCloseTo(tileableValueNoise(x, z, 8), 10);
            expect(tileableValueNoise(x, z - 8, 8)).toBeCloseTo(tileableValueNoise(x, z, 8), 10);
        }
    });

    it('is continuous', () => {
        expect(Math.abs(tileableValueNoise(3.999999, 2, 8) - tileableValueNoise(4, 2, 8))).toBeLessThan(1e-4);
    });
});

describe('tileableFbm', () => {
    it('wraps seamlessly over the unit tile and stays in [0, 1)', () => {
        for (let i = 0; i < 20; i++) {
            const u = i / 20;
            const v = (i * 7) / 20 - Math.floor((i * 7) / 20);
            const value = tileableFbm(u, v);
            expect(tileableFbm(u + 1, v)).toBeCloseTo(value, 10);
            expect(tileableFbm(u, v + 1)).toBeCloseTo(value, 10);
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThan(1);
        }
    });
});
