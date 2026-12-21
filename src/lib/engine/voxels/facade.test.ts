import { describe, expect, it } from 'vitest';
import { rng } from '#lib/core/data/rng';
import { box, putter, styleOf } from './facade';
import { Blocks, Material } from './town';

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
