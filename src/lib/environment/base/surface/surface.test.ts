import { describe, expect, it } from 'vitest';
import type { Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import { at } from '#lib/environment/control/transform';
import { Pavement } from './pavement';
import { Road } from './road';

type Cube = [number, number, number, number];
const cubes = (emit: (put: Put) => void): Cube[] => {
    const out: Cube[] = [];
    emit((u, y, s, material) => out.push([u, y, s, material]));
    return out;
};

describe('Road', () => {
    const road = () => {
        const r = new Road({ reach: 6, long: 12, crossing: [5, 8], covers: [[3, 2]] });
        r.place(at([0, 0.4, 0]));
        return cubes(r.emit);
    };

    it('lays asphalt between its edges and along its run, with paint and a cover', () => {
        const made = road();
        const materials = new Set(made.map(([, , , m]) => m));

        expect(Math.max(...made.map(([u]) => Math.abs(u)))).toBeLessThan(6);
        expect(Math.max(...made.map(([, , s]) => s))).toBeLessThan(12);
        expect(materials).toEqual(new Set([Material.Asphalt, Material.Paint, Material.Trim]));
    });
});

describe('Pavement', () => {
    it('is stone with a kerb toward the middle, on whichever side it lies', () => {
        for (const side of [1, -1] as const) {
            const walk = new Pavement({ wall: 10, side, wide: 3, top: 2, from: 0, to: 6 });
            walk.place(at([0, 0, 0]));
            const made = cubes(walk.emit);
            const kerb = made.filter(([, , , m]) => m === Material.Trim);

            expect(made.some(([, , , m]) => m === Material.Stone)).toBe(true);
            expect(kerb.every(([u]) => Math.abs(u) < 8)).toBe(true);
            expect(made.every(([u]) => u * side > 0)).toBe(true);
        }
    });
});
