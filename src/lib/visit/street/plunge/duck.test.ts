import { describe, expect, it } from 'vitest';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { duck, DUCK } from './duck';
import { HALF } from '#lib/visit/street/layout';

describe('the tentacle over the wires', () => {
    it('is made of tendril cubes only, reaching in from the right-hand wall', () => {
        const blocks = new Blocks();
        duck(blocks);

        expect(blocks.out.length).toBeGreaterThan(10);
        expect(blocks.out.every((b) => b.material === Material.Tendril && b.seed === DUCK.seed)).toBe(true);
        expect(Math.max(...blocks.out.map((b) => b.at[0]))).toBeGreaterThan(HALF - 3);
    });

    it('comes no further in than its tip, so every other way passes it by', () => {
        const blocks = new Blocks();
        duck(blocks);

        expect(Math.min(...blocks.out.map((b) => b.at[0]))).toBeGreaterThan(DUCK.tip - 3);
    });

    it('hangs high enough to slide under at the way, and too low to run under', () => {
        const blocks = new Blocks();
        duck(blocks);
        const near = blocks.out.filter((b) => Math.abs(b.at[0] - DUCK.u) < 1.5);

        expect(near.length).toBeGreaterThan(0);
        expect(Math.min(...near.map((b) => b.at[1] - b.size / 2))).toBeGreaterThan(0);
    });

    it('is the same each time it is made', () => {
        const [a, b] = [new Blocks(), new Blocks()];
        duck(a);
        duck(b);

        expect(a.out).toEqual(b.out);
    });
});
