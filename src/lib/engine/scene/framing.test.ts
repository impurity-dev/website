import { describe, expect, it } from 'vitest';
import { irisOffset, placeEye, screenToWorld, searchPoint, worldToScreen, type View } from './framing';

const view: View = { pose: { position: [0, 2, -20], target: [0, 2, 0] }, fov: Math.PI / 3, aspect: 1.6 };

describe('framing', () => {
    it('puts the screen centre straight ahead of the camera', () => {
        const [x, y, z] = screenToWorld(view, [0, 0], 10);

        expect([x, y, z].map((n) => Math.round(n * 1e6) / 1e6)).toEqual([0, 2, -10]);
    });

    it('is undone by worldToScreen', () => {
        const world = screenToWorld(view, [0.4, -0.3], 12);
        const { at, depth } = worldToScreen(view, world);

        expect(at[0]).toBeCloseTo(0.4, 6);
        expect(at[1]).toBeCloseTo(-0.3, 6);
        expect(depth).toBeCloseTo(12, 6);
    });

    it('gives a point behind the camera a negative depth', () => {
        expect(worldToScreen(view, [0, 2, -40]).depth).toBeLessThan(0);
    });

    it('holds the eye between 9 and 30 units out, facing the camera', () => {
        const near = placeEye({ ...view, pose: { position: [0, 2, -5], target: [0, 2, 0] } }, [0, 0], 0.2);
        const far = placeEye({ ...view, pose: { position: [0, 2, -500], target: [0, 2, 0] } }, [0, 0], 0.2);
        const from = (p: { centre: number[] }, cam: number) => Math.abs(p.centre[2] - cam);

        expect(from(near, -5)).toBeCloseTo(9, 6);
        expect(from(far, -500)).toBeCloseTo(30, 6);
        expect(near.normal[2]).toBeLessThan(0);
    });

    it('looks at the same place for the same time, and snaps elsewhere later', () => {
        expect(searchPoint(3.2)).toEqual(searchPoint(3.2));
        expect(searchPoint(0.5)).not.toEqual(searchPoint(2.5));
        for (const t of [0, 1, 7.7, 40]) {
            const [x, y] = searchPoint(t);
            expect(Math.abs(x)).toBeLessThanOrEqual(0.85);
            expect(y).toBeGreaterThanOrEqual(-0.6);
            expect(y).toBeLessThanOrEqual(0.3);
        }
    });

    it('turns the iris toward the look, capped, and centres it when staring', () => {
        const [x] = irisOffset([0, 0], [1, 0], 0);
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThanOrEqual(0.3);
        expect(irisOffset([0, 0], [1, 1], 1)).toEqual([0, 0]);
        expect(irisOffset([0.5, 0.5], [0.5, 0.5], 0)).toEqual([0, 0]);
    });
});
