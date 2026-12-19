import { describe, expect, it } from 'vitest';
import { moverAt, moverMatrices, type Mover } from './movers';

const walker = (extra: Partial<Mover> = {}): Mover => ({
    way: [
        [0, 0, 0],
        [10, 0, 0],
        [10, 0, 10]
    ],
    speed: 2,
    from: 0,
    seed: 0.5,
    parts: [{ at: [0, 1, 0], size: [1, 2, 1], material: 1 as never, swing: { axis: 'ahead', reach: 1, phase: 0 } }],
    ...extra,
    gait: 1
});

describe('moverAt', () => {
    it('walks its way at its speed and says which way it heads', () => {
        const { at, heading } = moverAt(walker(), 2);

        expect(at).toEqual([4, 0, 0]);
        expect(heading).toEqual([1, 0]);
    });

    it('turns the corner, and begins again at the end', () => {
        expect(moverAt(walker(), 7).heading).toEqual([0, 1]);
        expect(moverAt(walker(), 10).at).toEqual([0, 0, 0]);
        expect(moverAt(walker(), 11).at).toEqual([2, 0, 0]);
    });

    it('starts `from` along it', () => {
        expect(moverAt(walker({ from: 5 }), 0).at).toEqual([5, 0, 0]);
    });
});

describe('moverMatrices', () => {
    it('writes sixteen floats a part, the mover seed and the position in the last column', () => {
        const out = moverMatrices([walker()], 0);

        expect(out).toHaveLength(16);
        expect(out[7]).toBeCloseTo(0.5);
        expect(out[12]).toBeCloseTo(Math.sin(20));
        expect([out[13], out[15]]).toEqual([1, 1]);
    });

    it('draws a hidden mover as nothing', () => {
        const out = moverMatrices([walker()], 0, undefined, () => true);

        expect(out.every((n) => n === 0)).toBe(true);
    });
});
