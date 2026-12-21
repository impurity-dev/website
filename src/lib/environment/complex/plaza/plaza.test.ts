import { describe, expect, it } from 'vitest';
import type { Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import { at } from '#lib/environment/control/transform';
import { Plaza } from './plaza';

type Cube = { at: [number, number, number]; material: number };
const made = (plinth: number) => {
    const plaza = new Plaza({ half: 10, lamp: 8, plinth });
    plaza.place(at([50, 0.5, 100]));
    const out: Cube[] = [];
    const put: Put = (u, y, s, material) => out.push({ at: [u, y, s], material });
    plaza.emit(put);
    return { plaza, out };
};

describe('Plaza', () => {
    it('is paved across its square, and no further than its half width', () => {
        const { out } = made(0);
        const stone = out.filter((c) => c.material === Material.Stone);

        expect(stone.length).toBeGreaterThan(0);
        expect(Math.min(...stone.map((c) => c.at[0]))).toBeGreaterThanOrEqual(40 - 1);
        expect(Math.max(...stone.map((c) => c.at[2]))).toBeLessThanOrEqual(110 + 1);
    });

    it('lights its four corners, lamps reaching in over the square', () => {
        const lanterns = made(0).out.filter((c) => c.material === Material.Lantern);

        expect(lanterns).toHaveLength(4);
        expect(lanterns.every((c) => Math.abs(c.at[0] - 50) < 10 && c.at[1] > 8)).toBe(true);
    });

    it('raises a plinth in the middle only when asked, and names its top as `centre`', () => {
        expect(made(0).out.some((c) => c.material === Material.Concrete)).toBe(false);
        const { plaza, out } = made(3);

        expect(out.some((c) => c.material === Material.Concrete)).toBe(true);
        expect(plaza.anchor('centre').position[1]).toBeGreaterThan(3);
        expect(() => plaza.anchor('nowhere')).toThrow();
    });
});
