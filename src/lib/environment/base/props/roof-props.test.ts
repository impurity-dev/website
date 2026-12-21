import { describe, expect, it } from 'vitest';
import type { Put } from '#lib/engine/voxels/facade';
import { at } from '#lib/environment/control/transform';
import { Antenna } from './antenna';
import { Dish } from './dish';
import { Planter } from './planter';
import { WaterTank } from './water-tank';

type Cube = { at: [number, number, number]; material: number; size: number };
const cubes = (emit: (put: Put) => void): Cube[] => {
    const out: Cube[] = [];
    emit((u, y, s, material, size = 0.75) => out.push({ at: [u, y, s], material, size }));
    return out;
};
const extent = (made: Cube[], axis: 0 | 1 | 2) => [Math.min(...made.map((c) => c.at[axis])), Math.max(...made.map((c) => c.at[axis]))];

describe('WaterTank', () => {
    it('is a ring of cubes as wide as its radius, over legs, standing on the position', () => {
        const tank = new WaterTank({ radius: 2 });
        tank.place(at([10, 5, 20]));
        const made = cubes(tank.emit);

        expect(extent(made, 1)[0]).toBe(5);
        expect(extent(made, 0)[1]).toBeGreaterThan(11.9);
        expect(extent(made, 0)[0]).toBeLessThan(8.1);
    });
});

describe('Antenna', () => {
    it('is a mast as tall as it is told, with a neon tip, from its foot', () => {
        const mast = new Antenna({ high: 12 });
        mast.place(at([1, 30, 2]));
        const made = cubes(mast.emit);

        expect(extent(made, 1)).toEqual([30, 42]);
        expect(made.filter((c) => c.at[1] === 42)).toHaveLength(1);
    });
});

describe('Dish', () => {
    it('stands on a post and its bowl faces away from its side', () => {
        const [east, west] = ([-1, 1] as const).map((side) => {
            const dish = new Dish({ side });
            dish.place(at([0, 10, 0]));
            return cubes(dish.emit).filter((c) => c.at[1] > 12.5);
        });

        expect(Math.min(...west.map((c) => c.at[0]))).toBeLessThan(Math.min(...east.map((c) => c.at[0])) - 0.1);
    });
});

describe('Planter', () => {
    it('is a box 2.25 out from its corner, on its side, 1.5 high', () => {
        const box = new Planter({ side: -1 });
        box.place(at([4, 8, 1]));
        const made = cubes(box.emit);

        expect(extent(made, 0)[1]).toBeLessThanOrEqual(4);
        expect(extent(made, 0)[0]).toBeLessThan(2.5);
        expect(extent(made, 1)[0]).toBeGreaterThanOrEqual(8);
    });
});
