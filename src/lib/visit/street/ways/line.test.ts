import { describe, expect, it } from 'vitest';
import { RAIL } from '#lib/visit/street/layout';
import { BEND, bendAt, onLine, turnedBy } from './line';

describe('the line', () => {
    it('runs straight at the station, before the bend, and straight again after it', () => {
        expect(bendAt(0)).toEqual({ off: 0, heading: 0 });
        expect(bendAt(BEND.from)).toEqual({ off: 0, heading: 0 });
        expect(bendAt(BEND.from + BEND.long + 10)).toEqual({ off: 0, heading: 0 });
    });

    it('swings out and back, farthest at the middle of the curve, where it heads straight again', () => {
        const middle = bendAt(BEND.from + BEND.long / 2);

        expect(middle.off).toBeCloseTo(BEND.out);
        expect(middle.heading).toBeCloseTo(0);
        expect(bendAt(BEND.from + BEND.long * 0.25).heading).toBeGreaterThan(0);
        expect(bendAt(BEND.from + BEND.long * 0.75).heading).toBeLessThan(0);
    });

    it('never stands off the line by more than it swings out', () => {
        for (let u = 0; u < BEND.from + BEND.long + 100; u += 25) {
            const { off } = bendAt(u);

            expect(off).toBeGreaterThanOrEqual(0);
            expect(off).toBeLessThanOrEqual(BEND.out + 1e-9);
        }
    });

    it('turns a step without changing its length or its height', () => {
        const turned = turnedBy([3, 2, 4], 0.7);

        expect(Math.hypot(turned[0], turned[2])).toBeCloseTo(5);
        expect(turned[1]).toBe(2);
        expect(turnedBy([3, 2, 4], 0)).toEqual([3, 2, 4]);
    });

    it('leaves a point on the rails as it was before the bend, and carries it with the line after', () => {
        expect(onLine([10, 1, RAIL.s])).toEqual([10, 1, RAIL.s]);
        const [, , s] = onLine([BEND.from + BEND.long / 2, 1, RAIL.s]);

        expect(s).toBeCloseTo(RAIL.s + BEND.out);
    });
});
