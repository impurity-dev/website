import { describe, expect, it } from 'vitest';
import { rng } from '#lib/core/rng';
import { surroundings } from './surroundings';

const clearing = { x: 10, z: -4, radius: 100 };

describe('surroundings', () => {
    it('grows the same country for the same seed', () => {
        expect(surroundings(clearing, rng(7))).toEqual(surroundings(clearing, rng(7)));
        expect(surroundings(clearing, rng(7))).not.toEqual(surroundings(clearing, rng(8)));
    });

    it('leaves the middle of the clearing bare at ground level', () => {
        const cells = surroundings(clearing, rng(3));

        expect(cells.length).toBeGreaterThan(0);
        const low = cells.filter((c) => c.at[1] < 0);
        expect(low.every((c) => Math.hypot(c.at[0] - clearing.x, c.at[2] - clearing.z) > clearing.radius)).toBe(true);
    });
});
