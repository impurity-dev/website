import { describe, expect, it } from 'vitest';
import shader from '#lib/engine/shaders/wgsl/town.vertex.wgsl?raw';
import { ARCADE } from './layout';
import { arcadeDoors } from '#lib/visit/street/fx/street-glass';
import { doorsShut } from '#lib/visit/street/ways/marks';

describe('the train’s doors in the town shader', () => {
    it('draw nothing once open', () => {
        expect(shader).toContain('let tucked = step(0.01, sliding);');
    });
});

describe('the arcade’s doors of glass', () => {
    const { half, high } = ARCADE.door;
    /** How wide and high each leaf is drawn. */
    const leaves = (shut: number, built?: Parameters<typeof arcadeDoors>[1]) => {
        const m = arcadeDoors(shut, built);
        return [0, 16].map((o) => [Math.hypot(m[o], m[o + 2]), m[o + 5], ...m.slice(o + 12, o + 15)]);
    };

    it('meet in the middle once shut, filling the frame', () => {
        const [a, b] = leaves(1);
        for (const [wide, tall] of [a, b]) {
            expect(wide).toBeCloseTo(half);
            expect(tall).toBe(high);
        }
        expect(Math.hypot(a[2] - b[2], a[4] - b[4])).toBeCloseTo(half);
    });

    it('run back into the frame as they open, and are nothing once open', () => {
        const [a, b] = leaves(0.5);
        expect(a[0]).toBeCloseTo(half / 2);
        expect(Math.hypot(a[2] - b[2], a[4] - b[4])).toBeCloseTo(half * 1.5);
        for (const [wide, tall] of leaves(0)) expect([wide, tall]).toEqual([0, 0]);
    });

    it('are not there before the build reaches them', () => {
        for (const [wide] of leaves(1, { elapsed: 0, focus: [0, 0, 0] })) expect(wide).toBe(0);
    });
});

describe('the arcade’s doors', () => {
    const at = ARCADE.s;

    it('open as you come up to them while it can be gone into', () => {
        for (const beat of ['ride', 'platform', 'roam', 'arcade']) {
            expect(doorsShut(beat, at - 40), beat).toBe(true);
            expect(doorsShut(beat, at - 12), beat).toBe(false);
            expect(doorsShut(beat, at + 20), beat).toBe(false);
        }
    });

    it('never shut on you, and stay shut once you have left', () => {
        expect(doorsShut('leave', at + 10)).toBe(false);
        expect(doorsShut('leave', at - 2)).toBe(false);
        expect(doorsShut('leave', at - 12)).toBe(true);
        expect(doorsShut('seen', at - 12)).toBe(true);
        expect(doorsShut(undefined, at - 12)).toBe(true);
    });
});
