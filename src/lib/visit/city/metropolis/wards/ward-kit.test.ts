import { describe, expect, it } from 'vitest';
import { cubesOf } from '#lib/_test/cubes';
import { rng } from '#lib/engine/shared/rng';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { BUILDINGS, placeOf } from '#lib/visit/city/metropolis/plan';
import { bayFront, container, crane, deck, footbridge, hangBays, lampsBefore, rowOf, wardGrid } from './ward-kit';
import { putter } from '#lib/engine/voxels/facade';

describe('wardGrid', () => {
    it('moves the world’s axes to the ward: u east, s along +z', () => {
        const { frame } = wardGrid('edge');
        const [cx, , cz] = placeOf('edge').centre;
        const [x, y, z] = frame.at([10, 7, 3]);

        expect(y).toBe(7);
        expect(x - cx).toBeCloseTo(-30);
        expect(z - cz).toBe(3);
    });

    it('says where a world point is on the grid, the other way round', () => {
        const { frame, on } = wardGrid('canals');
        const [x, , z] = frame.at([12, 0, -9]);

        expect(on(x, z)).toEqual([12, -9]);
    });
});

describe('bayFront', () => {
    it('stands a little behind the bays so they hang out on brackets, differing by ward', () => {
        expect(bayFront('edge')).toBeGreaterThan(0);
        expect(new Set(['edge', 'tower', 'canals'].map((w) => bayFront(w as never))).size).toBeGreaterThan(1);
    });
});

describe('rowOf', () => {
    const row = () => rowOf(rng(5), { s0: 0, s1: 120, depth: 24 }, { low: 3, high: 7, again: 4 });

    it('fills the way from end to end with buildings, one after another', () => {
        const all = row();

        expect(all.length).toBeGreaterThan(4);
        expect(all[0].s0).toBe(0);
        for (let i = 1; i < all.length; i++) expect(all[i].s0).toBe(all[i - 1].s1);
        expect(all.at(-1)!.s1).toBeGreaterThan(110);
    });

    it('keeps each within the heights asked, and no two neighbours the same', () => {
        const all = row();

        for (const b of all) {
            expect(b.storeys).toBeGreaterThanOrEqual(3);
            expect(b.storeys).toBeLessThanOrEqual(7);
        }
        for (let i = 1; i < all.length; i++) expect(all[i].storeys).not.toBe(all[i - 1].storeys);
    });

    it('gives each a shop front when asked, and is the same for the same seed', () => {
        const shut = rowOf(rng(5), { s0: 0, s1: 60, depth: 24 }, { low: 3, high: 5, again: 4, shop: 'shutter' });

        expect(shut.every((b) => b.style.shop === 'shutter')).toBe(true);
        expect(row()).toEqual(row());
    });
});

describe('what a ward is dressed with', () => {
    const lays = (fn: (b: Blocks) => void) => cubesOf(fn);

    it('lays a deck on piles, with a kerb along its edge', () => {
        const cubes = lays((b) => deck(b, { west: 0, east: 12, s0: 0, s1: 18, top: 5, piles: -8 }, 0.3));

        expect(cubes.length).toBeGreaterThan(100);
        expect(Math.min(...cubes.map((c) => c.at[1]))).toBeLessThan(0);
        expect(Math.max(...cubes.map((c) => c.at[1]))).toBeGreaterThanOrEqual(5);
    });

    it('lays lamps before a row of buildings', () => {
        const row = rowOf(rng(2), { s0: 0, s1: 60, depth: 20 }, { low: 3, high: 5, again: 4 });

        expect(lays((b) => lampsBefore(b, row, 6, 5)).length).toBeGreaterThan(10);
    });

    it('hangs each of a ward’s bays on brackets of steel, and grows them into the wall unless told not to', () => {
        const [bay] = BUILDINGS;
        const front = bayFront(bay.ward);
        const grown = lays((b) => hangBays(b, bay.ward, front, 5, 0.4));
        const bare = lays((b) => hangBays(b, bay.ward, front, 5, 0.4, false));

        expect(bare.length).toBeGreaterThan(0);
        expect(bare.every((c) => c.material === Material.Metal)).toBe(true);
        expect(grown.length).toBeGreaterThan(bare.length);
    });

    it('builds a footbridge with a floor, rails and a truss under it', () => {
        const cubes = lays((b) => footbridge(b, { u0: 0, u1: 3, y: 10, s0: 0, s1: 20, floor: 0 }));

        expect(new Set(cubes.map((c) => c.material))).toEqual(new Set([Material.Metal, Material.Trim]));
        expect(Math.min(...cubes.map((c) => c.at[1]))).toBeLessThan(9);
    });

    it('stands a crane, tall, its cab lit, its jib out toward -u', () => {
        const cubes = lays((b) => crane(b, [50, 10], 0));

        expect(Math.max(...cubes.map((c) => c.at[1]))).toBeGreaterThan(46);
        expect(cubes.some((c) => c.material === Material.Warm)).toBe(true);
        expect(Math.min(...cubes.map((c) => c.at[0]))).toBeLessThan(20);
    });

    it('stacks a shipping container, ribbed down its side', () => {
        const blocks = new Blocks();
        container(putter(blocks, 0.2, 10, 0), [5, 0, 0]);

        expect(blocks.out.length).toBeGreaterThan(50);
        expect(blocks.out.some((c) => c.material === Material.Trim)).toBe(true);
    });
});
