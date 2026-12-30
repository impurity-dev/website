import { describe, expect, it } from 'vitest';
import { at } from '#lib/engine/math/placement';
import { Hologram, yawOf } from './hologram';

const make = () => new Hologram({ transform: { position: [1, 2, 3], rotation: [0, yawOf([0, 2]), 0], scale: [10, 20, 1] }, tint: [1, 0.5, 0.25] });
const laid = (h: Hologram) => {
    const m = new Float32Array(32);
    h.writeMatrix(m, 16);
    return m.slice(16);
};

describe('Hologram', () => {
    it('writes out of it, up it and across it as columns, its colour in the spare row, all lit at first', () => {
        const m = laid(make());

        // facing +z: out of it is z, across it is -x
        expect([m[0], m[2]]).toEqual([0, 0.05].map(Math.fround));
        expect(m[3]).toBe(1);
        expect(m[5]).toBe(20);
        expect(m[8]).toBe(-10);
        expect(Array.from(m.slice(12, 16))).toEqual([1, 2, 3, 1]);
    });

    it('turns about the vertical to look along a step on the ground', () => {
        expect(yawOf([0, 1])).toBe(0);
        expect(yawOf([1, 0])).toBeCloseTo(Math.PI / 2);
    });

    it('is changed until settled, and again when placed, painted or lit another way', () => {
        const h = make();
        expect(h.changed).toBe(true);
        h.settle();
        expect(h.changed).toBe(false);
        h.ignite(100);
        expect(h.changed).toBe(false);
        h.place(at([0, 0, 0]));
        expect(h.changed).toBe(true);
        h.settle();
        h.paint([0, 1, 0]);
        expect(h.changed).toBe(true);
        h.settle();
        h.ignite(-1);
        expect(h.changed).toBe(true);
        expect(laid(h)[5]).toBe(0);
    });

    it('comes on in its own time, or simply on once its moment has come when less motion is asked for', () => {
        const h = make();
        h.ignite(-1);
        expect([laid(h)[5], laid(h)[3]]).toEqual([0, 0]);
        h.ignite(0.1);
        expect(laid(h)[5]).toBeGreaterThan(0);
        expect(laid(h)[5]).toBeLessThan(20);
        h.ignite(0.1, true);
        expect([laid(h)[5], laid(h)[3]]).toEqual([20, 1]);
    });
});
