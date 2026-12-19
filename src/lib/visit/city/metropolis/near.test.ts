import { describe, expect, it } from 'vitest';
import { WARDS } from '#lib/sims/topology';
import { NEAR_STREETS, wardsNear } from './near';

const [first] = WARDS;

describe('wardsNear', () => {
    it('always includes the ward itself', () => {
        for (const ward of WARDS) expect(wardsNear(ward.id).has(ward.id)).toBe(true);
    });

    it('reaches further with more hops, never fewer', () => {
        for (const ward of WARDS) {
            const sizes = [0, 1, 2, 3].map((hops) => wardsNear(ward.id, hops).size);

            expect(sizes, ward.id).toEqual([...sizes].sort((a, b) => a - b));
        }
        expect(wardsNear(first.id, 0).size).toBe(1);
    });

    it('is one set handed back for the usual reach, and a fresh one for another', () => {
        expect(wardsNear(first.id)).toBe(wardsNear(first.id));
        expect(wardsNear(first.id, 1)).not.toBe(wardsNear(first.id, 1));
        expect(NEAR_STREETS).toBe(2);
    });

    it('leaves some wards out of the reach, so the rest stand as stone', () => {
        const reached = new Set(WARDS.flatMap((w) => [...wardsNear(w.id)]));

        expect(reached.size).toBeGreaterThan(0);
        expect(WARDS.some((w) => wardsNear(first.id).size < WARDS.length && !wardsNear(first.id).has(w.id))).toBe(true);
    });
});
