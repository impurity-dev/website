import { describe, expect, it } from 'vitest';
import { add3, cross3, dist3, dot3, len3, mix3, norm3, scale3, sub3 } from './vec3';

describe('vec3', () => {
    it('adds, subtracts and scales', () => {
        expect(add3([1, 2, 3], [4, 5, 6])).toEqual([5, 7, 9]);
        expect(sub3([4, 5, 6], [1, 2, 3])).toEqual([3, 3, 3]);
        expect(scale3([1, 2, 3], 2)).toEqual([2, 4, 6]);
    });
    it('dot and cross follow the right-hand rule', () => {
        expect(dot3([1, 2, 3], [4, 5, 6])).toBe(32);
        expect(cross3([1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1]);
    });
    it('measures length and distance', () => {
        expect(len3([2, 3, 6])).toBe(7);
        expect(dist3([1, 1, 1], [3, 4, 7])).toBe(7);
    });
    it('norm3 gives length 1, and leaves zero at zero', () => {
        expect(len3(norm3([0, 3, 4]))).toBeCloseTo(1);
        expect(norm3([0, 0, 0])).toEqual([0, 0, 0]);
    });
    it('mix3 runs from a to b', () => {
        expect([mix3([0, 0, 0], [2, 4, 6], 0), mix3([0, 0, 0], [2, 4, 6], 0.5), mix3([0, 0, 0], [2, 4, 6], 1)]).toEqual([
            [0, 0, 0],
            [1, 2, 3],
            [2, 4, 6]
        ]);
    });
});
