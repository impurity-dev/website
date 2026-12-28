import { describe, expect, it } from 'vitest';
import { keepApart, type Body } from './spacing';

const near = (a: Body, b: Body) => Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]);

describe('bodies keep apart', () => {
    it('leaves those that are far enough alone, and the order and gaps of the list', () => {
        const bodies: (Body | undefined)[] = [{ at: [0, 0, 0], held: false }, undefined, { at: [5, 0, 0], held: false }];
        const out = keepApart(bodies, 2);
        expect(out[1]).toBeUndefined();
        expect(out[0]!.at).toEqual([0, 0, 0]);
        expect(out[2]!.at).toEqual([5, 0, 0]);
    });

    it('pushes two free bodies apart, half each, on the ground only', () => {
        const [a, b] = keepApart(
            [
                { at: [0, 3, 0], held: false },
                { at: [1, 5, 0], held: false }
            ],
            3
        ) as Body[];
        expect(near(a, b)).toBeGreaterThanOrEqual(3 - 1e-9);
        expect(a.at[0]).toBeCloseTo(-1);
        expect(b.at[0]).toBeCloseTo(2);
        expect([a.at[1], b.at[1]]).toEqual([3, 5]);
    });

    it('never moves one that is held: the free one gives way', () => {
        const [held, free] = keepApart(
            [
                { at: [0, 0, 0], held: true },
                { at: [0.5, 0, 0.5], held: false }
            ],
            3
        ) as Body[];
        expect(held.at).toEqual([0, 0, 0]);
        expect(near(held, free)).toBeGreaterThanOrEqual(3 - 1e-9);
        const [a, b] = keepApart(
            [
                { at: [0, 0, 0], held: true },
                { at: [0.5, 0, 0], held: true }
            ],
            3
        ) as Body[];
        expect([a.at, b.at]).toEqual([
            [0, 0, 0],
            [0.5, 0, 0]
        ]);
    });

    it('parts bodies exactly on one another, and does not change what it was given', () => {
        const input: Body[] = [
            { at: [2, 0, 2], held: false },
            { at: [2, 0, 2], held: false }
        ];
        const [a, b] = keepApart(input, 2) as Body[];
        expect(near(a, b)).toBeGreaterThanOrEqual(2 - 1e-9);
        expect(input[0].at).toEqual([2, 0, 2]);
    });

    it('settles a crowd of free bodies none of whom overlap', () => {
        const crowd: Body[] = Array.from({ length: 5 }, (_, i) => ({ at: [i * 0.2, 0, 0] as [number, number, number], held: false }));
        const out = keepApart(crowd, 1) as Body[];
        for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) expect(near(out[i], out[j])).toBeGreaterThan(0.6);
    });
});
