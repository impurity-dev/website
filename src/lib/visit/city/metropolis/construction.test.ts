import { describe, expect, it } from 'vitest';
import { BUILD } from '#lib/engine/effects/build';
import type { District } from './metropolis';
import { Construction } from './construction';

const FOCUS: [number, number, number] = [0, 0, 0];
const FAR: [number, number, number] = [400, 0, 0];

const district = (staging?: () => unknown) => ({ staging }) as unknown as District;

describe('Construction', () => {
    it('is wholly there once nothing is being built and nothing undone', () => {
        const c = new Construction({ districts: [] });

        expect(c.solid(FAR)).toBe(1);
        expect(c.sinceBuilt(FAR)).toBe(Infinity);
    });

    it('has nothing stand where the build has not reached, and all of it once it has', () => {
        const c = new Construction({ districts: [] });
        c.building = { elapsed: 0, focus: FOCUS };
        expect(c.solid(FAR)).toBe(0);
        expect(c.sinceBuilt(FAR)).toBeLessThan(0);
        c.building = { elapsed: 1000, focus: FOCUS };

        expect(c.solid(FAR)).toBe(1);
        expect(c.sinceBuilt(FAR)).toBeGreaterThan(0);
    });

    it('thins as a trip breaks the world apart, to nothing', () => {
        const c = new Construction({ districts: [] });
        c.undone = 0.25;
        expect(c.solid(FAR)).toBe(0.75);
        c.undone = 2;

        expect(c.solid(FAR)).toBe(0);
    });

    it('takes a district’s own staging over the plain build while it is watched from there', () => {
        const stage = { elapsed: 0, focus: FOCUS, shape: BUILD };
        const c = new Construction({ districts: [district(), district(() => stage)] });
        c.building = { elapsed: 1000, focus: FOCUS };

        expect(c.staging()).toBe(stage);
        expect(c.solid(FAR)).toBe(0);
    });

    it('has no staging when no district has one', () => {
        expect(new Construction({ districts: [district(() => undefined)] }).staging()).toBeUndefined();
    });
});
