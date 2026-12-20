import { describe, expect, it } from 'vitest';
import { J } from '#lib/engine/voxels/figures/person';
import { PASSENGERS, passengerStances } from './passengers';
import { STREET_FRAME } from '#lib/visit/street/layout';
import { passBegins, PASS_HEARD, trainAt } from '#lib/visit/street/ways/train';

describe('the people aboard', () => {
    const at = (time: number, sway: number) => passengerStances(STREET_FRAME, time, sway);
    const moved = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[2] - b[2]);

    it('sway with the car, those on their feet more than those sat down', () => {
        const [left, right] = [at(3, -1), at(3, 1)];
        PASSENGERS.forEach((p, i) => {
            const far = moved(left[i].at, right[i].at);
            if (p.pose === 'sit') expect(far).toBeLessThan(0.2);
            else expect(far).toBeGreaterThan(0.4);
        });
    });

    it('look about, each in their own time', () => {
        const necks = PASSENGERS.map((_, i) => {
            const turns = Array.from({ length: 120 }, (_, t) => at(1 + t * 0.1, 0)[i].angles![J.neck]);
            return Math.max(...turns) - Math.min(...turns);
        });
        for (const turned of necks) expect(turned).toBeGreaterThan(0.4);
    });

    it('hold still with the clock stopped (less motion)', () => {
        const [a, b] = [at(0, 0), at(0, 0)];
        expect(a).toEqual(b);
        PASSENGERS.forEach((p, i) => expect(moved(a[i].at, STREET_FRAME.at(p.at))).toBeCloseTo(0));
    });
});

describe('a train going by', () => {
    it('is heard once a pass, as it comes near', () => {
        let before: number | undefined;
        let heard = 0;
        let passes = 0;
        for (let t = 0; t < 120; t += 0.1) {
            const now = trainAt(t);
            if (passBegins(before, now)) {
                heard++;
                expect(Math.abs(now!)).toBeGreaterThan(PASS_HEARD - 10);
            }
            if (now !== undefined && before === undefined) passes++;
            before = now;
        }
        expect(passes).toBeGreaterThan(2);
        expect(heard).toBeGreaterThanOrEqual(passes - 1);
        expect(heard).toBeLessThanOrEqual(passes);
    });
});
