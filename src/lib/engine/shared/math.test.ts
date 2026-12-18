import { describe, expect, it } from 'vitest';
import { composeToArray, quatFromEulerToRef, translationToArray, type QuatTuple } from './math';

/** Transform a point with a Babylon-layout matrix (row-vector convention: p' = p · M). */
const transformPoint = (m: Float32Array, [x, y, z]: number[], offset = 0) => [
    x * m[offset + 0] + y * m[offset + 4] + z * m[offset + 8] + m[offset + 12],
    x * m[offset + 1] + y * m[offset + 5] + z * m[offset + 9] + m[offset + 13],
    x * m[offset + 2] + y * m[offset + 6] + z * m[offset + 10] + m[offset + 14]
];

const expectClose = (actual: ArrayLike<number>, expected: number[]) => {
    expect(actual).toHaveLength(expected.length);
    expected.forEach((value, i) => expect(actual[i]).toBeCloseTo(value, 5));
};

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

describe('quatFromEulerToRef', () => {
    it('returns the identity quaternion for zero angles', () => {
        expectClose(quatFromEulerToRef(0, 0, 0, [9, 9, 9, 9]), [0, 0, 0, 1]);
    });

    it('writes into and returns the provided tuple', () => {
        const out: QuatTuple = [0, 0, 0, 0];
        expect(quatFromEulerToRef(1, 2, 3, out)).toBe(out);
    });

    it('produces a pure Y rotation for yaw', () => {
        const half = Math.PI / 4;
        expectClose(quatFromEulerToRef(0, Math.PI / 2, 0, [0, 0, 0, 0]), [0, Math.sin(half), 0, Math.cos(half)]);
    });

    it.each([
        [0.3, -1.2, 2.5],
        [Math.PI, Math.PI / 3, -Math.PI / 7],
        [10, 20, 30]
    ])('produces unit quaternions (%f, %f, %f)', (x, y, z) => {
        const [qx, qy, qz, qw] = quatFromEulerToRef(x, y, z, [0, 0, 0, 0]);
        expect(Math.hypot(qx, qy, qz, qw)).toBeCloseTo(1, 6);
    });
});

describe('composeToArray', () => {
    it('builds the identity from unit scale, identity rotation and zero translation', () => {
        expectClose(composeToArray([1, 1, 1], [0, 0, 0, 1], [0, 0, 0], new Float32Array(16)), IDENTITY);
    });

    it('applies scale, then rotation, then translation', () => {
        const q = quatFromEulerToRef(0, Math.PI / 2, 0, [0, 0, 0, 0]);
        const m = composeToArray([2, 2, 2], q, [10, 0, 5], new Float32Array(16));

        // Babylon is left-handed: +90° yaw maps +X to -Z.
        expectClose(transformPoint(m, [1, 0, 0]), [10, 0, 3]);
        expectClose(transformPoint(m, [0, 1, 0]), [10, 2, 5]);
    });

    it('writes at the given offset without touching neighbouring matrices', () => {
        const out = new Float32Array(48).fill(7);
        composeToArray([1, 1, 1], [0, 0, 0, 1], [1, 2, 3], out, 16);

        expect(Array.from(out.subarray(0, 16))).toEqual(Array(16).fill(7));
        expect(Array.from(out.subarray(32))).toEqual(Array(16).fill(7));
        expectClose(transformPoint(out, [0, 0, 0], 16), [1, 2, 3]);
    });
});

describe('translationToArray', () => {
    it('writes a translation matrix, overwriting previous contents', () => {
        const out = new Float32Array(16).fill(5);
        translationToArray(4, -2, 9, out);

        expectClose(out, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 4, -2, 9, 1]);
    });

    it('writes at an offset', () => {
        const out = new Float32Array(32);
        translationToArray(1, 2, 3, out, 16);

        expect(Array.from(out.subarray(0, 16))).toEqual(Array(16).fill(0));
        expectClose(transformPoint(out, [1, 1, 1], 16), [2, 3, 4]);
    });
});
