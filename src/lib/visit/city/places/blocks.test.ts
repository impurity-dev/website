import { describe, expect, it } from 'vitest';
import { ball, box, ring, strut } from './blocks';

const c: [number, number, number] = [0.5, 0.5, 0.5];

describe('place blocks', () => {
    it('builds a box that is hollow, only its outside', () => {
        expect(box([0, 0, 0], [4, 4, 4], 1, { c })).toHaveLength(4 ** 3 - 2 ** 3);
        expect(box([0, 0, 0], [2, 2, 2], 1, { c })).toHaveLength(8);
    });

    it('stands a box on its base, centred across', () => {
        const voxels = box([10, 5, -3], [3, 2, 3], 2, { c });
        const ys = voxels.map((v) => v.p[1]);
        const xs = voxels.map((v) => v.p[0]);

        expect(Math.min(...ys)).toBeCloseTo(5 + 1);
        expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(10);
    });

    it('draws a strut from one end to the other, close enough to look joined', () => {
        const voxels = strut([0, 0, 0], [10, 0, 0], 1, { c });

        expect(voxels[0].p).toEqual([0, 0, 0]);
        expect(voxels.at(-1)!.p).toEqual([10, 0, 0]);
        for (let i = 1; i < voxels.length; i++) expect(voxels[i].p[0] - voxels[i - 1].p[0]).toBeLessThanOrEqual(1.1 + 1e-9);
    });

    it('lets a strut pulse along its length, each block a little behind the last', () => {
        const [a, b] = strut([0, 0, 0], [3, 0, 0], 1, { c }, true);

        expect(b.p2).toBeGreaterThan(a.p2!);
        expect(strut([0, 0, 0], [3, 0, 0], 1, { c })[0].m).toBeUndefined();
    });

    it('keeps a ring at its radius, in the plane asked for', () => {
        for (const plane of ['xz', 'zy', 'xy'] as const) {
            const voxels = ring([0, 0, 0], 5, plane, 1, { c });
            const axis = plane === 'xz' ? 1 : plane === 'zy' ? 0 : 2;

            expect(voxels.length, plane).toBeGreaterThanOrEqual(8);
            for (const v of voxels) {
                expect(Math.hypot(...v.p), plane).toBeCloseTo(5);
                expect(v.p[axis], plane).toBeCloseTo(0);
            }
        }
    });

    it('makes a ball a shell, within its radius', () => {
        const voxels = ball([0, 0, 0], 4, 1, { c });

        expect(voxels.length).toBeGreaterThan(0);
        for (const v of voxels) expect(Math.hypot(...v.p)).toBeLessThanOrEqual(4 + 1e-9);
    });
});
