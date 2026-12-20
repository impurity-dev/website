import { describe, expect, it } from 'vitest';
import { divePosition, droneState, HULL, overTops } from './flight';

const patrol = { centre: [0, 0, 0], radius: 40, height: 20, floor: 0 } as never;

describe('droneState', () => {
    it('flies the same rounds for the same time', () => {
        expect(droneState(1, 3, 12, patrol, 0, [5, 0, 5])).toEqual(droneState(1, 3, 12, patrol, 0, [5, 0, 5]));
    });

    it('keeps to its patrol while idle, and shines its light on the ground', () => {
        const { position, target } = droneState(0, 3, 5, patrol, 0, [100, 0, 100]);

        expect(Math.hypot(position[0], position[2])).toBeLessThanOrEqual(41);
        expect(target[1]).toBe(0);
    });

    it('closes in on the quarry and turns its light on them as the hunt rises', () => {
        const quarry: [number, number, number] = [30, 0, 30];
        const far = droneState(0, 3, 5, patrol, 0, quarry);
        const hunting = droneState(0, 3, 5, patrol, 1, quarry);
        const gap = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

        expect(gap(hunting.position, quarry)).toBeLessThan(gap(far.position, quarry));
        expect(hunting.target).toEqual(expect.arrayContaining([quarry[0]]));
        expect(gap(hunting.target, quarry)).toBeLessThan(1e-6);
    });
});

describe('overTops', () => {
    it('leaves it alone where nothing stands, lifts it over what does, never lowers it', () => {
        const air = (x: number) => (x > 0 ? 30 : 0);

        expect(overTops([-1, 5, 0], air)).toEqual([-1, 5, 0]);
        expect(overTops([1, 5, 0], air)).toEqual([1, 30 + HULL.over, 0]);
        expect(overTops([1, 99, 0], air)).toEqual([1, 99, 0]);
        expect(overTops([1, 5, 0], undefined)).toEqual([1, 5, 0]);
    });

    it('lets a fallen one lie closer', () => {
        expect(overTops([0, 0, 0], () => 10, 0.5)[1]).toBe(10.5);
    });
});

describe('divePosition', () => {
    const view = { pose: { position: [0, 0, 0] as [number, number, number], target: [0, 0, 1] as [number, number, number] }, fov: 1, aspect: 1.5 };

    it('comes from afar and ends up close', () => {
        expect(divePosition(view, 0)[2]).toBeCloseTo(34, 5);
        expect(divePosition(view, 1)[2]).toBeCloseTo(8, 5);
    });
});
