import { describe, expect, it } from 'vitest';
import type { Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import { at } from '#lib/environment/control/transform';
import { Alley } from './alley';

type Cube = { at: [number, number, number]; material: number; size: number };
const cubes = (emit: (put: Put) => void): Cube[] => {
    const out: Cube[] = [];
    emit((u, y, s, material, size = 0.75) => out.push({ at: [u, y, s], material, size }));
    return out;
};

const alley = (unlit = false) => {
    const made = new Alley({ side: -1, wide: 6, deep: 18, high: 15, paved: 1.6, unlit, seen: 3 });
    made.place(at([-15.75, 0.5, 100]));
    return cubes(made.emit);
};

describe('Alley', () => {
    it('is cut back into the side it is on, from its mouth, between its two walls and under its roof', () => {
        const made = alley();

        expect(Math.max(...made.map((c) => c.at[0]))).toBeLessThan(-15.75);
        expect(Math.min(...made.map((c) => c.at[0]))).toBeLessThan(-33);
        expect(Math.min(...made.map((c) => c.at[2]))).toBeLessThan(100);
        expect(Math.max(...made.map((c) => c.at[2]))).toBeGreaterThan(106);
        expect(made.some((c) => c.material === Material.Asphalt)).toBe(true);
    });

    it('is void past the light when it is unlit, and never when it is not', () => {
        expect(alley().some((c) => c.material === Material.Void)).toBe(false);
        expect(alley(true).some((c) => c.material === Material.Void)).toBe(true);
    });
});
