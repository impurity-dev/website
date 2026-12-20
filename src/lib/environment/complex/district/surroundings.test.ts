import { describe, expect, it } from 'vitest';
import { rng } from '#lib/core/data/rng';
import { seededRandom } from '#lib/_test/random';
import { at } from '#lib/environment/control/transform';
import { Surroundings } from './surroundings';

const clearing = { x: 10, z: -4, radius: 100 };
const surroundings = (random: () => number) => {
    const country = new Surroundings({ radius: clearing.radius });
    country.place(at([clearing.x, 0, clearing.z]));
    return country.cells(random);
};

describe('surroundings', () => {
    it('grows the same country for the same seed', () => {
        expect(surroundings(rng(7))).toEqual(surroundings(rng(7)));
        expect(surroundings(rng(7))).not.toEqual(surroundings(rng(8)));
    });

    it('leaves the middle of the clearing bare at ground level', () => {
        const cells = surroundings(rng(3));

        expect(cells.length).toBeGreaterThan(0);
        const low = cells.filter((c) => c.at[1] < 0);
        expect(low.every((c) => Math.hypot(c.at[0] - clearing.x, c.at[2] - clearing.z) > clearing.radius)).toBe(true);
    });
});

describe('what grows round a place', () => {
    const wide = { x: 40, z: -10, radius: 100 };
    const country = (seed: number) => {
        const made = new Surroundings({ radius: wide.radius });
        made.place(at([wide.x, 0, wide.z]));
        return made.cells(seededRandom(seed));
    };

    it('is the same for the same numbers, and never inside the clearing', () => {
        const cells = country(4);
        expect(country(4)).toEqual(cells);
        expect(cells.length).toBeGreaterThan(10_000);
        expect(cells.length).toBeLessThan(250_000);
        const near = cells.filter((c) => Math.hypot(c.at[0] - wide.x, c.at[2] - wide.z) < wide.radius);
        expect(near.map((c) => c.at)).toEqual([]);
    });

    it('stands all round, and reaches up out of sight', () => {
        const cells = country(9);
        const quarter = (c: { at: number[] }) => `${c.at[0] > wide.x}${c.at[2] > wide.z}`;
        expect(new Set(cells.map(quarter)).size).toBe(4);
        expect(Math.max(...cells.map((c) => c.at[1]))).toBeGreaterThan(150);
    });
});
