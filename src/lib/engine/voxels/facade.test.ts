import { describe, expect, it } from 'vitest';
import { rng } from '#lib/core/data/rng';
import { box, building, COARSE, farBuilding, FINE, putter, STOREY, styleOf, type Building } from './facade';
import { Blocks, Material } from './town';

const make = (storeys = 4, seed = 3): Building => ({ side: 1, s0: 0, s1: 24, storeys, depth: 12, seed, style: styleOf(rng(seed), storeys) });

describe('styleOf', () => {
    it('dresses the same building the same way for the same seed', () => {
        expect(styleOf(rng(5), 6)).toEqual(styleOf(rng(5), 6));
    });

    it('keeps its windows and piers within their sizes, never a balcony and a fire escape together', () => {
        for (let seed = 0; seed < 60; seed++) {
            const style = styleOf(rng(seed), 6);

            expect(style.window).toBeGreaterThanOrEqual(3);
            expect(style.window).toBeLessThanOrEqual(5);
            expect(style.pier).toBeGreaterThanOrEqual(2);
            expect(style.pier).toBeLessThanOrEqual(3);
            expect(style.balconies && style.fireEscape).toBe(false);
            if (style.setback !== undefined) expect(style.setback).toBeLessThan(6);
        }
    });
});

describe('box', () => {
    it('fills every slot, or only the outside when hollow', () => {
        const cubes = (hollow: boolean) => {
            let n = 0;
            box(() => n++, [0, 3], [0, 3], [0, 3], Material.Concrete, 1, hollow);
            return n;
        };

        expect(cubes(false)).toBe(27);
        expect(cubes(true)).toBe(26);
    });
});

describe('putter', () => {
    it('lays a cube whose light swells from the floor to the top', () => {
        const blocks = new Blocks();
        const put = putter(blocks, 0.4, 10, 0);
        put(0.1, 0.1, 0.1, Material.Concrete, 1);
        put(0.1, 9.5, 0.1, Material.Concrete, 1);

        expect(blocks.out[0].along).toBeLessThan(blocks.out[1].along);
        expect(blocks.out.every((b) => b.seed === 0.4)).toBe(true);
    });
});

describe('building', () => {
    it('is the same cubes for the same building, and taller with more storeys', () => {
        const lay = (b: Building) => {
            const blocks = new Blocks();
            building(blocks, b, { floor: 0, face: 10 });
            return blocks.out;
        };

        expect(lay(make(4))).toEqual(lay(make(4)));
        const top = (cubes: ReturnType<typeof lay>) => Math.max(...cubes.map((c) => c.at[1]));
        expect(top(lay(make(8)))).toBeGreaterThan(top(lay(make(4))));
        expect(top(lay(make(4)))).toBeGreaterThanOrEqual(4 * STOREY);
    });

    it('stands on the side it is given, in front of its face line', () => {
        const blocks = new Blocks();
        building(blocks, { ...make(3), side: -1 }, { floor: 0, face: 10 });

        expect(blocks.out.every((c) => c.at[0] < 0)).toBe(true);
    });
});

describe('farBuilding', () => {
    it('is the same bulk in far fewer cubes, none finer than the coarse size', () => {
        const near = new Blocks();
        const far = new Blocks();
        building(near, make(5), { floor: 0, face: 10 });
        farBuilding(far, make(5), { floor: 0, face: 10 });

        expect(far.out.length).toBeLessThan(near.out.length / 2);
        expect(far.out.every((c) => c.size >= COARSE || c.size >= FINE)).toBe(true);
        expect(far.out.some((c) => c.size === COARSE)).toBe(true);
    });
});
