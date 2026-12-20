import { describe, expect, it } from 'vitest';
import { BLEND, pointAt, walkThrough } from './waypoint-legs';

describe('a heading through a corner', () => {
    const legs = [
        walkThrough([
            [0, 0, 0],
            [0, 0, 10],
            [10, 0, 10]
        ])
    ];

    it('turns gradually over the corner instead of jumping at it', () => {
        let last = pointAt(legs, 0).heading;
        let biggest = 0;
        for (let d = 0.05; d < 20; d += 0.05) {
            const h = pointAt(legs, d).heading;
            biggest = Math.max(biggest, Math.abs(h - last));
            last = h;
        }
        // a right angle, spread over two blends, in steps of 0.05 units
        expect(biggest).toBeLessThan((Math.PI / 2 / (2 * BLEND)) * 0.05 * 1.5);
    });

    it('leaves the straights and the position alone', () => {
        expect(pointAt(legs, 3).heading).toBeCloseTo(0);
        expect(pointAt(legs, 17).heading).toBeCloseTo(Math.PI / 2);
        expect(pointAt(legs, 10).at).toEqual([0, 0, 10]);
    });
});
