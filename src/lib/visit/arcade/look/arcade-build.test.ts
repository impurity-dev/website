import { describe, expect, it, vi } from 'vitest';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { box, COARSE, FINE, putter } from './arcade-build';
import { ROOM } from '#lib/visit/arcade/room/room';

describe('putter', () => {
    it('lays a fine cube of the seed, its position along the height of the room', () => {
        const blocks = new Blocks();
        putter(blocks, 7)(1, ROOM.ceiling / 2, 1, Material.Tendril);

        expect(blocks.out).toHaveLength(1);
        expect(blocks.out[0]).toMatchObject({ size: FINE, seed: 7, material: Material.Tendril });
        expect(blocks.out[0].along).toBeCloseTo(0.5, 1);
    });

    it('measures that position against another top when given one, and lays a bigger cube when asked', () => {
        const blocks = new Blocks();
        putter(blocks, 1, 10)(0, 5, 0, Material.Tendril, COARSE);

        expect(blocks.out[0]).toMatchObject({ size: COARSE, along: 0.5 });
    });
});

describe('box', () => {
    const cubes = (hollow: boolean, size?: number) => {
        const put = vi.fn();
        box(put, [0, 3], [0, 3], [0, 3], Material.Tendril, size, hollow);
        return put;
    };

    it('fills a box with a cube for each step of each side', () => {
        const put = cubes(false, 1);

        expect(put).toHaveBeenCalledTimes(27);
        expect(put).toHaveBeenCalledWith(0.5, 0.5, 0.5, Material.Tendril, 1);
    });

    it('lays only the outside when hollow: all but the middle', () => {
        expect(cubes(true, 1)).toHaveBeenCalledTimes(26);
    });

    it('takes the corners in either order', () => {
        const [a, b] = [vi.fn(), vi.fn()];
        box(a, [0, 2], [0, 2], [0, 2], Material.Tendril, 1);
        box(b, [2, 0], [2, 0], [2, 0], Material.Tendril, 1);

        expect(b.mock.calls).toEqual(a.mock.calls);
    });

    it('steps by the fine size unless told another', () => {
        const put = vi.fn();
        box(put, [0, FINE * 2], [0, FINE], [0, FINE], Material.Tendril);

        expect(put).toHaveBeenCalledTimes(2);
    });
});
