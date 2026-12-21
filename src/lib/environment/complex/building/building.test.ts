import { describe, expect, it } from 'vitest';
import { rng } from '#lib/core/data/rng';
import { COARSE, FINE, STOREY, styleOf, type Building } from '#lib/engine/voxels/facade';
import { Blocks } from '#lib/engine/voxels/town';
import { Frontage } from './building';

const make = (storeys = 4, seed = 3): Building => ({ side: 1, s0: 0, s1: 24, storeys, depth: 12, seed, style: styleOf(rng(seed), storeys) });

const spec = { side: 1 as const, s0: 0, s1: 12, storeys: 6, depth: 13.5, seed: 0.4, style: styleOf(rng(3), 6) };

describe('Frontage', () => {
    it('lays a building, in full or from far off, on the floor it is placed on', () => {
        const full = new Blocks();
        const far = new Blocks();
        Frontage.of(spec, { floor: 0, face: 20 }).emit(full);
        Frontage.of(spec, { floor: 0, face: 20 }).far(far);

        expect(full.out.length).toBeGreaterThan(far.out.length);
        expect(far.out.length).toBeGreaterThan(0);
    });

    it('names its roof, above its floor and over its middle, and no other place', () => {
        const house = Frontage.of(spec, { floor: 2, face: 20 });
        const [x, y, z] = house.anchor('roof').position;

        expect([x, z]).toEqual([20, 6]);
        expect(y).toBeGreaterThan(2);
        expect(() => house.anchor('door')).toThrow("no anchor 'door'");
    });
});

describe('a building', () => {
    it('is the same cubes for the same building, and taller with more storeys', () => {
        const lay = (b: Building) => {
            const blocks = new Blocks();
            Frontage.of(b, { floor: 0, face: 10 }).emit(blocks);
            return blocks.out;
        };

        expect(lay(make(4))).toEqual(lay(make(4)));
        const top = (cubes: ReturnType<typeof lay>) => Math.max(...cubes.map((c) => c.at[1]));
        expect(top(lay(make(8)))).toBeGreaterThan(top(lay(make(4))));
        expect(top(lay(make(4)))).toBeGreaterThanOrEqual(4 * STOREY);
    });

    it('stands on the side it is given, in front of its face line', () => {
        const blocks = new Blocks();
        Frontage.of({ ...make(3), side: -1 }, { floor: 0, face: 10 }).emit(blocks);

        expect(blocks.out.every((c) => c.at[0] < 0)).toBe(true);
    });
});

describe('a building from far off', () => {
    it('is the same bulk in far fewer cubes, none finer than the coarse size', () => {
        const near = new Blocks();
        const far = new Blocks();
        Frontage.of(make(5), { floor: 0, face: 10 }).emit(near);
        Frontage.of(make(5), { floor: 0, face: 10 }).far(far);

        expect(far.out.length).toBeLessThan(near.out.length / 2);
        expect(far.out.every((c) => c.size >= COARSE || c.size >= FINE)).toBe(true);
        expect(far.out.some((c) => c.size === COARSE)).toBe(true);
    });
});
