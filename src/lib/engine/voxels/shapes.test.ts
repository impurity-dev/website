import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { bezier, blockHeight, blockWidth, catenary, fitPixel, greeble, motes, Motion, panel, pingPong, polylinePoints, radial, textBlock } from './shapes';

describe('pingPong', () => {
    it('goes 0 → 1 → 0 over two periods', () => {
        expect(pingPong(0, 4)).toBe(0);
        expect(pingPong(2, 4)).toBe(0.5);
        expect(pingPong(4, 4)).toBe(1);
        expect(pingPong(6, 4)).toBe(0.5);
        expect(pingPong(8, 4)).toBe(0);
    });
});

describe('curves', () => {
    it('bezier hits its endpoints', () => {
        const pts = bezier([0, 0, 0], [1, 5, 0], [2, 5, 0], [3, 0, 0], 10);
        expect(pts).toHaveLength(11);
        expect(pts[0]).toEqual([0, 0, 0]);
        expect(pts[10]).toEqual([3, 0, 0]);
    });

    it('catenary sags in the middle and keeps its ends', () => {
        const pts = catenary([0, 10, 0], [10, 10, 0], 4, 10);
        expect(pts[0][1]).toBe(10);
        expect(pts[10][1]).toBe(10);
        expect(pts[5][1]).toBeCloseTo(6);
    });

    it('polylinePoints fills segments at the given step without duplicating joints', () => {
        const pts = polylinePoints(
            [
                [0, 0, 0],
                [2, 0, 0],
                [2, 2, 0]
            ],
            1
        );
        expect(pts).toEqual([
            [0, 0, 0],
            [1, 0, 0],
            [2, 0, 0],
            [2, 1, 0],
            [2, 2, 0]
        ]);
    });

    it('radial is a unit vector on XZ', () => {
        const [x, y, z] = radial(1.2);
        expect(Math.hypot(x, z)).toBeCloseTo(1);
        expect(y).toBe(0);
    });
});

describe('greeble', () => {
    it('keeps unsplit voxels and splits others into 2-4 small pieces', () => {
        const points = Array.from({ length: 200 }, (_, i): [number, number, number] => [i, 0, 0]);
        const voxels = greeble(points, 1, seededRandom(3), () => ({ c: [1, 1, 1] }), 0.3);
        expect(voxels.length).toBeGreaterThan(points.length);
        expect(voxels.length).toBeLessThanOrEqual(points.length * 4);
        for (const v of voxels) expect(v.s as number).toBeLessThanOrEqual(1.06);
    });

    it('never splits with a zero chance', () => {
        const voxels = greeble(
            [
                [0, 0, 0],
                [1, 0, 0]
            ],
            1,
            seededRandom(1),
            () => ({ c: [1, 1, 1] }),
            0
        );
        expect(voxels).toHaveLength(2);
    });
});

describe('text blocks', () => {
    const lines = [
        { text: 'TITLE', pixel: 0.3, color: [1, 1, 1] as [number, number, number], e: 2 },
        {
            text: 'small print',
            pixel: 0.1,
            color: [1, 1, 1] as [number, number, number],
            e: 1,
            gapAbove: 0.5
        }
    ];

    it('measures stacked lines', () => {
        expect(blockHeight(lines)).toBeCloseTo(0.3 * 7 + 0.1 * 2 + 0.5 + 0.1 * 7);
        expect(blockWidth(lines)).toBeCloseTo((5 * 6 - 1) * 0.3);
    });

    it('fitPixel shrinks long text to fit and caps short text', () => {
        expect(fitPixel('AB', 100, 0.3)).toBe(0.3);
        expect(fitPixel('A'.repeat(20), 10, 1) * (20 * 6 - 1)).toBeCloseTo(10);
    });

    it('textBlock centres on its centre and carries motion', () => {
        const voxels = textBlock(lines, {
            centre: [0, 10, 0],
            normal: [0, 0, -1],
            motion: { m: Motion.Orbit, p1: 0.1 }
        });
        const ys = voxels.map((v) => v.p[1]);
        expect((Math.max(...ys) + Math.min(...ys)) / 2).toBeCloseTo(10, 0);
        expect(voxels.every((v) => v.m === Motion.Orbit && v.p1 === 0.1)).toBe(true);
        expect(voxels.every((v) => v.p[2] === 0)).toBe(true);
    });

    it('panel sits behind the text plane with a glowing frame', () => {
        const voxels = panel(4, 2, {
            centre: [0, 0, 0],
            normal: [0, 0, -1],
            cell: 1,
            color: [0, 0, 0],
            frame: [1, 0, 0],
            frameGlow: 2
        });
        expect(voxels.every((v) => v.p[2] > 0)).toBe(true);
        expect(voxels.filter((v) => v.e === 2).length).toBeGreaterThan(0);
        expect(voxels.filter((v) => v.e === 0).length).toBeGreaterThan(0);
    });
});

describe('motes', () => {
    it('scatters within the cylinder with the requested motion', () => {
        const random = seededRandom(9);
        const voxels = motes(100, random, {
            minRadius: 5,
            maxRadius: 10,
            minY: 0,
            maxY: 20,
            size: [0.1, 0.2],
            color: () => [1, 1, 1],
            e: [1, 2],
            motion: { m: Motion.Fall, p1: 2, p2: 50 }
        });
        expect(voxels).toHaveLength(100);
        for (const v of voxels) {
            const r = Math.hypot(v.p[0], v.p[2]);
            expect(r).toBeGreaterThanOrEqual(5 - 1e-9);
            expect(r).toBeLessThanOrEqual(10 + 1e-9);
            expect(v.m).toBe(Motion.Fall);
        }
    });
});
