import { describe, expect, it } from 'vitest';
import { seeded } from './random';

describe('seeded', () => {
    it('gives the same numbers for the same seed, and others for another', () => {
        const run = (seed: number) => {
            const next = seeded(seed);
            return Array.from({ length: 10 }, next);
        };

        expect(run(4)).toEqual(run(4));
        expect(run(4)).not.toEqual(run(5));
    });

    it('stays within 0 up to 1, and spreads across it', () => {
        const next = seeded(9);
        const values = Array.from({ length: 2000 }, next);

        expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
        expect(values.filter((v) => v < 0.5).length).toBeGreaterThan(900);
        expect(values.filter((v) => v < 0.5).length).toBeLessThan(1100);
    });
});
