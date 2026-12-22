import { describe, expect, it } from 'vitest';
import { CAFE, HALF, STALL } from '#lib/visit/street/layout';
import { MAN, PEOPLE } from './people';

describe('the people who stay in the street', () => {
    it('is each held in a pose, facing along one of the grid’s axes', () => {
        expect(PEOPLE.length).toBeGreaterThanOrEqual(8);
        for (const p of PEOPLE) {
            expect(Math.abs(p.faces[0]) + Math.abs(p.faces[1])).toBe(1);
            expect(p.pose).toBeTruthy();
        }
    });

    it('has people about in the first stretch too, spread along it, so the road is not bare before the stall', () => {
        const early = PEOPLE.filter((p) => p.at[2] > 10 && p.at[2] < STALL.s).map((p) => p.at[2]);
        expect(early.length).toBeGreaterThanOrEqual(8);
        // no gap of more than about twenty units between neighbours from the first to the stall
        const along = [10, ...early.sort((a, b) => a - b), STALL.s];
        for (let i = 1; i < along.length; i++) expect(along[i] - along[i - 1]).toBeLessThan(20);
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
        // (the man of the first walk stands in the long alleys, far out of the street)
        for (const p of PEOPLE.slice(0, MAN.leaning)) {
            expect(Math.abs(p.at[0])).toBeLessThanOrEqual(HALF + 5);
            expect(Math.abs(p.at[0])).toBeGreaterThan(2);
        }
    });
});
