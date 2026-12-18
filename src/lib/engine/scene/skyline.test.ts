import { describe, expect, it } from 'vitest';
import { Skyline } from './skyline';

describe('the skyline', () => {
    it('is the top of the highest thing on each patch, and nothing where nothing stands', () => {
        const sky = new Skyline({ patch: 4 });
        sky.addCubes(
            [
                [1, 10, 1],
                [1, 20, 1],
                [30, 5, 30]
            ],
            2
        );
        expect(sky.topAt(1, 1)).toBe(21);
        expect(sky.topAt(30, 30)).toBe(6);
        expect(sky.topAt(100, 100)).toBe(-Infinity);
        // near enough: within the radius asked about
        expect(sky.topAt(7, 1, 4)).toBe(21);
    });

    it('reads cubes packed for drawing: where each is, and its size', () => {
        const sky = new Skyline({ patch: 4 });
        const matrices = new Float32Array(32);
        // a cube of side 3 at (10, 4, -6), turned, and one of side 1 at (50, 1, 50)
        matrices.set([0, 0, -3, 0, 0, 3, 0, 0, 3, 0, 0, 0, 10, 4, -6, 1], 0);
        matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 50, 1, 50, 1], 16);
        sky.addPacked({ matrices, count: 2 });
        expect(sky.topAt(10, -6)).toBeCloseTo(5.5);
        expect(sky.topAt(50, 50)).toBeCloseTo(1.5);
    });
});
