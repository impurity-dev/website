import { describe, expect, it } from 'vitest';
import { gridOf, streetPoint } from './layout';

describe('the street layout', () => {
    it('undoes a street point onto its grid', () => {
        const [u, y, s] = gridOf(streetPoint(40, 3, 7));
        expect(u).toBeCloseTo(3, 5);
        expect(y).toBe(7);
        expect(s).toBeCloseTo(40, 5);
    });

    it('carries the mouth of the street to its own start', () => {
        expect(gridOf(streetPoint(0, 0, 0))[2]).toBeCloseTo(0, 5);
    });
});
