import { describe, expect, it } from 'vitest';
import { CAFE, HALF, STALL } from '#lib/visit/street/layout';
import { PEOPLE } from './people';

describe('the people who stay in the street', () => {
    it('is each held in a pose, facing along one of the grid’s axes', () => {
        expect(PEOPLE.length).toBeGreaterThanOrEqual(8);
        for (const p of PEOPLE) {
            expect(Math.abs(p.faces[0]) + Math.abs(p.faces[1])).toBe(1);
            expect(p.pose).toBeTruthy();
        }
    });

    it('seats those who sit, and only them', () => {
        for (const p of PEOPLE) expect(p.pose === 'sit').toBe(p.seat !== undefined);
    });

    it('has a cook behind the noodle stall and a barista behind the bar, working', () => {
        const work = PEOPLE.filter((p) => p.pose === 'work');

        expect(work.some((p) => p.at[0] > 0 && Math.abs(p.at[2] - STALL.s) < STALL.long)).toBe(true);
        expect(work.some((p) => p.at[0] < 0 && Math.abs(p.at[2] - CAFE.s) < CAFE.long)).toBe(true);
    });

    it('keeps everyone inside the street’s walls and out of the road’s middle', () => {
        for (const p of PEOPLE) {
            expect(Math.abs(p.at[0])).toBeLessThanOrEqual(HALF + 5);
            expect(Math.abs(p.at[0])).toBeGreaterThan(2);
        }
    });
});
