import { describe, expect, it } from 'vitest';
import type { Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import { rng } from '#lib/core/data/rng';
import { at } from '#lib/environment/control/transform';
import { AirConditioner } from './air-conditioner';
import { Balcony } from './balcony';
import { Drainpipe } from './drainpipe';
import { FireEscape } from './fire-escape';
import { Ledge } from './ledge';
import { NeonTrim } from './neon-trim';
import { Parapet } from './parapet';
import { SideWindows } from './side-windows';
import { Wall } from './wall';
import { WallLine } from './wall-line';
import { WindowBays } from './window-bays';

type Cube = { at: [number, number, number]; material: number; size: number };
const cubes = (emit: (put: Put) => void): Cube[] => {
    const out: Cube[] = [];
    emit((u, y, s, material, size = 0.75) => out.push({ at: [u, y, s], material, size }));
    return out;
};
const extent = (made: Cube[], axis: 0 | 1 | 2) => [Math.min(...made.map((c) => c.at[axis])), Math.max(...made.map((c) => c.at[axis]))];

const wall = new WallLine({ side: 1, face: 10 });
const floor = at([0, 0, 0]);

describe('WallLine', () => {
    it('is the face at a storey, steps back from the storey it is told to, and reaches out from it', () => {
        const stepped = new WallLine({ side: -1, face: 10, setback: 2 });

        expect(stepped.u(1)).toBeCloseTo(-10.375);
        expect(stepped.u(2)).toBeCloseTo(-10.375 - 2.25);
        expect(stepped.u(1, 2)).toBeCloseTo(-10.375 + 1.5);
    });
});

describe('Wall', () => {
    it('fills its extent from the position, in the size it is given', () => {
        const slab = new Wall({ across: [0, 3], up: [0, 3], along: [0, 3], material: Material.Concrete, size: 1.5 });
        slab.place(at([10, 0, 0]));
        const made = cubes(slab.emit);

        expect(made).toHaveLength(8);
        expect(extent(made, 0)).toEqual([10.75, 12.25]);
    });
});

describe('WindowBays', () => {
    it('centres whole bays between piers, and lights some windows from the random it is given', () => {
        const bays = new WindowBays({ wall, cols: 32, storeys: 4, window: 4, pier: 2, bands: true });
        bays.place(floor);
        const made = cubes((put) => bays.emit(put, rng(5)));

        expect(bays.bay).toBe(6);
        expect(bays.bays).toBe(5);
        expect(made.some((c) => c.material === Material.Warm)).toBe(true);
        expect(extent(made, 1)[0]).toBeGreaterThan(9.7);
    });

    it('is the same for the same random', () => {
        const bays = new WindowBays({ wall, cols: 32, storeys: 3, window: 3, pier: 2, bands: false });
        const lay = () => cubes((put) => bays.emit(put, rng(9)));

        expect(lay()).toEqual(lay());
    });
});

describe('Balcony, FireEscape and Ledge', () => {
    it('stand out from the wall at their storey: a slab, a landing with a ladder down, a ledge', () => {
        const slab = cubes(new Balcony({ wall, storey: 2, from: 4, to: 9 }).emit);
        const landing = cubes(new FireEscape({ wall, storey: 2, from: 4, to: 9 }).emit);
        const ledge = cubes(new Ledge({ side: 1, face: 10, storey: 2, cols: 10 }).emit);

        expect(extent(slab, 0)[0]).toBeLessThan(wall.u(2));
        expect(extent(landing, 1)[0]).toBeLessThan(extent(slab, 1)[0]);
        expect(extent(landing, 0)[0]).toBeLessThan(extent(slab, 0)[0]);
        expect(ledge.every((c) => c.at[0] >= 10)).toBe(true);
    });
});

describe('Parapet and NeonTrim', () => {
    it('a parapet caps the roof along the whole front', () => {
        const cap = cubes(new Parapet({ wall, storeys: 3, cols: 8 }).emit);

        expect(cap).toHaveLength(16);
        expect(extent(cap, 1)[0]).toBeGreaterThan(3 * 9.75);
    });

    it('a trim is neon up one edge and along the first floor', () => {
        const trim = cubes(new NeonTrim({ wall, storeys: 3, cols: 10, col: 0 }).emit);

        expect(trim.every((c) => c.material === Material.Neon)).toBe(true);
        expect(trim.length).toBe(2 * 13 + 8);
    });
});

describe('SideWindows', () => {
    it('is rows of coarse windows on both sides, from the storey above the ground', () => {
        const sides = new SideWindows({ side: 1, face: 10, storeys: 3, depth: 12, span: [0, 20] });
        sides.place(floor);
        const made = cubes((put) => sides.emit(put, rng(2)));

        expect(made.every((c) => c.size === 1.5)).toBe(true);
        expect(new Set(made.map((c) => c.at[2]))).toEqual(new Set([0.75, 19.25]));
        expect(extent(made, 1)[0]).toBeGreaterThan(9.7);
    });
});

describe('AirConditioner', () => {
    it('hangs two cubes out from the wall at its storey', () => {
        const wall = new WallLine({ side: 1, face: 10 });
        const unit = new AirConditioner({ wall, storey: 2, col: 3 });
        unit.place(at([0, 0, 0]));
        const made = cubes(unit.emit);

        expect(made).toHaveLength(8);
        expect(new Set(made.map((c) => c.at[0])).size).toBe(2);
        expect(extent(made, 2)[0]).toBeCloseTo(0.75 * 3.5);
    });
});

describe('Drainpipe', () => {
    it('runs from the floor to the top of the wall, one cube a row', () => {
        const wall = new WallLine({ side: 1, face: 10 });
        const pipe = new Drainpipe({ wall, storeys: 3, col: 1 });
        pipe.place(at([0, 4, 0]));
        const made = cubes(pipe.emit);

        expect(made).toHaveLength(39);
        expect(extent(made, 1)[0]).toBeCloseTo(4.375);
    });

    it('follows the wall where it steps back', () => {
        const wall = new WallLine({ side: 1, face: 10, setback: 2 });
        const pipe = new Drainpipe({ wall, storeys: 3, col: 1 });
        const us = new Set(cubes(pipe.emit).map((c) => c.at[0]));

        expect(us.size).toBe(2);
    });
});
