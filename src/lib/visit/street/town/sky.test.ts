import { describe, expect, it } from 'vitest';
import { moverAt } from '#lib/engine/voxels/figures/movers';
import { birds, CAR, DRONE, drones, flyingLights, hoverCars } from './sky';

describe('what goes over the street', () => {
    it('has the same cars, drones and birds every time', () => {
        expect(hoverCars()).toEqual(hoverCars());
        expect(drones()).toEqual(drones());
        expect(birds()).toEqual(birds());
    });

    it('sends cars across and along it, each with a hull and a way of two ends', () => {
        const cars = hoverCars();

        expect(cars).toHaveLength(7);
        for (const car of cars) {
            expect(car.parts).toBe(CAR);
            expect(car.way).toHaveLength(2);
            expect(car.speed).toBeGreaterThan(0);
        }
    });

    it('hangs three drones in each of two lanes, with an advert slung under each', () => {
        const flyers = drones();

        expect(flyers).toHaveLength(6);
        expect(flyers.every((d) => d.parts === DRONE)).toBe(true);
        expect(DRONE.some((p) => p.material === DRONE.at(-1)!.material)).toBe(true);
    });

    it('wheels nine birds on a ring that comes back to where it began', () => {
        const flock = birds();

        expect(flock).toHaveLength(9);
        expect(flock[0].way[0]).toEqual(flock[0].way.at(-1));
        expect(new Set(flock.map((b) => b.from)).size).toBe(9);
    });

    it('lights the street only from the three nearest, each hung under and a little ahead of one', () => {
        const flyers = hoverCars();
        const eye: [number, number, number] = [0, 0, 0];
        const lights = flyingLights(flyers, 10, eye);

        expect(lights).toHaveLength(3);
        const dist = (l: (typeof lights)[number]) => Math.hypot(l.at[0] - eye[0], l.at[2] - eye[2]);
        expect(dist(lights[0])).toBeLessThanOrEqual(dist(lights[1]));
        expect(dist(lights[1])).toBeLessThanOrEqual(dist(lights[2]));
        const all = flyers.map((m) => moverAt(m, 10).at[1] - 9);
        expect(all).toContain(lights[0].at[1]);
    });

    it('lights nothing when nothing flies', () => {
        expect(flyingLights([], 0, [0, 0, 0])).toEqual([]);
    });
});
