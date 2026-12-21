import { describe, expect, it } from 'vitest';
import type { Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import { WallLine } from '#lib/environment/base/structure/wall-line';
import { at } from '#lib/environment/control/transform';
import { Storefront } from './storefront';

type Cube = { at: [number, number, number]; material: number; size: number };
const cubes = (emit: (put: Put) => void): Cube[] => {
    const out: Cube[] = [];
    emit((u, y, s, material, size = 0.75) => out.push({ at: [u, y, s], material, size }));
    return out;
};

const wall = new WallLine({ side: 1, face: 10 });
const front = (shop: 'glass' | 'shutter') => {
    const shopfront = new Storefront({ wall, cols: 20, shop, storeys: 4 });
    shopfront.place(at([0, 0, 0]));
    return cubes(shopfront.emit);
};

describe('Storefront', () => {
    it('is the ground storey only, under a lintel', () => {
        const made = front('shutter');

        expect(Math.max(...made.map((c) => c.at[1]))).toBeLessThan(9.75);
        expect(made.some((c) => c.material === Material.Stone)).toBe(true);
    });

    it('is lit glass under an awning, or a shutter with none', () => {
        const glass = front('glass');
        const shutter = front('shutter');

        expect(glass.some((c) => c.material === Material.Warm)).toBe(true);
        expect(glass.some((c) => c.material === Material.Awning && c.at[0] < wall.u(0) - 0.5)).toBe(true);
        expect(shutter.some((c) => c.material === Material.Warm)).toBe(false);
        expect(shutter.some((c) => c.material === Material.Awning)).toBe(true);
    });
});
