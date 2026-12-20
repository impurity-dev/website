import { describe, expect, it } from 'vitest';
import { moverAt } from '#lib/engine/voxels/figures/movers';
import { ROADS, townCars } from './traffic';

describe('townCars', () => {
    it('drives a lane each way on each road, the same number of cars to a lane', () => {
        expect(townCars()).toHaveLength(ROADS.from.length * 2 * ROADS.cars);
    });

    it('is the same cars every time', () => {
        expect(townCars()).toEqual(townCars());
    });

    it('drives each lane at one pace, so nobody drives through anybody', () => {
        const cars = townCars();
        for (let i = 0; i < cars.length; i += ROADS.cars) {
            const lane = cars.slice(i, i + ROADS.cars);

            expect(new Set(lane.map((c) => c.speed)).size).toBe(1);
            expect(new Set(lane.map((c) => c.way)).size).toBe(1);
        }
    });

    it('gives each car a body of cubes with glass and lamps, and a way of more than a point', () => {
        for (const car of townCars().slice(0, 4)) {
            expect(car.parts.length).toBeGreaterThanOrEqual(4);
            expect(car.way.length).toBeGreaterThan(2);
            expect(Number.isFinite(moverAt(car, 5).at[0])).toBe(true);
        }
    });

    it('sends the cars of the two lanes opposite ways', () => {
        const [first] = townCars();
        const opposite = townCars()[ROADS.cars];

        expect(first.way[0]).not.toEqual(opposite.way[0]);
        const end = opposite.way.at(-1)!;

        expect(Math.hypot(first.way[0][0] - end[0], first.way[0][2] - end[2])).toBeLessThan(ROADS.lane * 2 + 1);
    });
});
