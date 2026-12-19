import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { CELL } from './lattice';
import { Flow, latticed, PLACE_SCALE, placeTable } from './latticed';
import { surroundings } from './surroundings';
import { Motion, type Voxel } from './block';

const block = (p: [number, number, number], more: Partial<Voxel> = {}): Voxel => ({
    p,
    c: [0.2, 0.4, 0.6],
    ...more
});
const onLattice = (v: number) => Math.abs(v / CELL - Math.round(v / CELL)) < 1e-6;
const key = (at: number[]) => at.join();

describe('a place on the lattice', () => {
    it('puts every cell on the lattice, where the block was, made larger', () => {
        const { cells } = latticed([[block([10, 2, -4], { s: 4 })]]);
        expect(cells.every((c) => c.at.every(onLattice))).toBe(true);
        for (const axis of [0, 1, 2]) {
            const all = cells.map((c) => c.at[axis]);
            const middle = (Math.min(...all) + Math.max(...all)) / 2;
            expect(Math.abs(middle - [10, 2, -4][axis] * PLACE_SCALE)).toBeLessThan(CELL);
            // about as wide as the block, made larger
            expect(Math.max(...all) - Math.min(...all)).toBeGreaterThan(4 * PLACE_SCALE - 2 * CELL);
        }
    });

    it('leaves no gap between blocks that touch, and never loses a small one', () => {
        const floor = Array.from({ length: 12 }, (_, i) => block([i, 0, 0], { s: 0.97 }));
        const xs = [...new Set(latticed([floor]).cells.map((c) => c.at[0]))].sort((a, b) => a - b);
        xs.slice(1).forEach((x, i) => expect(x - xs[i]).toBeCloseTo(CELL));
        expect(latticed([[block([0, 0, 0], { s: 0.05 })]]).cells).toHaveLength(1);
    });

    it('drops dust, which as whole cells would be noise, but nothing larger that drifts', () => {
        const mote = block([0, 0, 0], { s: 0.1, m: Motion.Orbit });
        const crate = block([9, 0, 0], { s: 1, m: Motion.Fall });
        expect(latticed([[mote]]).cells).toEqual([]);
        expect(latticed([[crate]]).cells.length).toBeGreaterThan(0);
    });

    it('gives a slot to whoever claims it first, and a group apart its own', () => {
        const here = [block([0, 0, 0])];
        const both = latticed([here, here], { claim: [1, 0] });
        expect(new Set(both.cells.map((c) => c.seed))).toEqual(new Set([1]));
        const apart = latticed([here, here], { apart: [1] });
        expect(new Set(apart.cells.map((c) => c.seed))).toEqual(new Set([0, 1]));
        const alike = latticed([here]);
        expect(new Set(alike.cells.map((c) => key(c.at))).size).toBe(alike.cells.length);
    });

    it('keeps one swatch for each look, and says how a cell moves', () => {
        const made = latticed([[block([0, 0, 0]), block([5, 0, 0]), block([10, 0, 0], { e: 1.4, m: Motion.Pulse }), block([15, 0, 0], { m: Motion.Bob })]]);
        expect(made.palette).toHaveLength(2);
        const at = (x: number) => made.cells.find((c) => Math.abs(c.at[0] - x * PLACE_SCALE) < 2)!;
        expect(at(0).kind).toBe(at(5).kind);
        expect(made.palette[at(10).kind][3]).toBeCloseTo(1.5);
        expect([at(0).along, at(10).along, at(15).along]).toEqual([Flow.still, Flow.flow, Flow.hover]);
    });

    it('writes the table the shader reads: every group there, then the swatches', () => {
        const made = latticed([[block([0, 0, 0])], [block([9, 0, 0], { c: [1, 0, 0] })]]);
        const { table, cells } = placeTable(made);
        expect([table[0], table[1], table[4], table[5]]).toEqual([0, 1, 0, 1]);
        for (const cell of cells) {
            expect(cell.kind).toBeGreaterThanOrEqual(made.groups);
            const red = table[cell.kind * 4];
            expect(red).toBeCloseTo(cell.seed === 1 ? 1 : 0.2);
        }
    });
});

describe('what grows round a place', () => {
    const clearing = { x: 40, z: -10, radius: 100 };

    it('is the same for the same numbers, and never inside the clearing', () => {
        const cells = surroundings(clearing, seededRandom(4));
        expect(surroundings(clearing, seededRandom(4))).toEqual(cells);
        expect(cells.length).toBeGreaterThan(10_000);
        expect(cells.length).toBeLessThan(250_000);
        const near = cells.filter((c) => Math.hypot(c.at[0] - clearing.x, c.at[2] - clearing.z) < clearing.radius);
        expect(near.map((c) => c.at)).toEqual([]);
    });

    it('stands all round, and reaches up out of sight', () => {
        const cells = surroundings(clearing, seededRandom(9));
        const quarter = (c: { at: number[] }) => `${c.at[0] > clearing.x}${c.at[2] > clearing.z}`;
        expect(new Set(cells.map(quarter)).size).toBe(4);
        expect(Math.max(...cells.map((c) => c.at[1]))).toBeGreaterThan(150);
    });
});
