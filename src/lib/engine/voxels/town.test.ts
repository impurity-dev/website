import { describe, expect, it } from 'vitest';
import { ABOARD, BLOCK_FILL, Blocks, FOLK, Material, packBlocks, WORLD_FRAME } from './town';

describe('Material', () => {
    it('gives each material its own id, clear of the aboard and folk flags', () => {
        const ids = Object.values(Material);

        expect(new Set(ids).size).toBe(ids.length);
        expect(ids.filter((id) => id < 64 || id >= 50).length).toBeGreaterThan(0);
        expect(ABOARD & FOLK).toBe(0);
    });
});

describe('Blocks', () => {
    it('snaps a cube to the centre of its slot and keeps only the first in it', () => {
        const blocks = new Blocks();
        blocks.add(0.1, 0.1, 0.1, 1, Material.Concrete, 0.3);
        blocks.add(0.9, 0.9, 0.9, 1, Material.Glass, 0.4);

        expect(blocks.out).toHaveLength(1);
        expect(blocks.out[0].at).toEqual([0.5, 0.5, 0.5]);
        expect(blocks.out[0].material).toBe(Material.Concrete);
    });

    it('lays cubes from its origin, and not where kept out', () => {
        const blocks = new Blocks({ origin: [10, 0, 0] });
        blocks.add(10.2, 0.2, 0.2, 1, Material.Concrete, 0);
        blocks.keepOut = () => true;
        blocks.add(20, 0, 0, 1, Material.Concrete, 0);

        expect(blocks.out.map((b) => b.at)).toEqual([[10.5, 0.5, 0.5]]);
    });

    it('holds `along` between 0 and 1', () => {
        const blocks = new Blocks();
        blocks.add(0, 0, 0, 1, Material.Concrete, 0, 7);

        expect(blocks.out[0].along).toBe(1);
    });
});

describe('packBlocks', () => {
    it('writes a matrix a cube, a little under the slot, with its data in the spare column', () => {
        const { matrices, count } = packBlocks([{ at: [1, 2, 3], size: 2, material: Material.Concrete, along: 0.5, seed: 0.7 }]);

        expect(count).toBe(1);
        expect(matrices[0]).toBeCloseTo(2 * BLOCK_FILL);
        expect(matrices[3]).toBe(0.5);
        expect(matrices[7]).toBeCloseTo(0.7);
        expect(matrices[11]).toBe(Material.Concrete);
        expect([...matrices.slice(12, 16)]).toEqual([1, 2, 3, 1]);
    });

    it('adds ABOARD to a cube carried with the train, and turns one that is turned', () => {
        const base = { at: [0, 0, 0] as [number, number, number], size: 1, material: Material.Concrete, along: 0, seed: 0 };
        const aboard = packBlocks([{ ...base, aboard: true }]).matrices;
        const turned = packBlocks([{ ...base, turn: Math.PI / 2 }], WORLD_FRAME).matrices;

        expect(aboard[11]).toBe(Material.Concrete + ABOARD);
        expect(turned[0]).toBeCloseTo(0);
        expect(turned[2]).toBeCloseTo(BLOCK_FILL);
    });
});
