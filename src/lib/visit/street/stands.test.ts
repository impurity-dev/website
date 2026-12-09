import { describe, expect, it } from 'vitest';
import { LEGS, RUNS, WRECK_WAY } from './chase';
import { onFallingCar, runWay, WAY_AIMS } from './stands';
import { gridOf, RAIL, streetPoint, TRAIN_FLOOR, WRECK } from './street';

describe('the ways of the chase, aimed at', () => {
	it('aims at every way, each of a leg its own way round from where it begins', () => {
		expect(Object.keys(WAY_AIMS).sort()).toEqual(Object.keys(RUNS).sort());
		for (const leg of LEGS) {
			const [x0, , z0] = streetPoint(leg.from[1], leg.from[0], 0);
			const words = [...Object.keys(leg.ways), ...Object.keys(leg.tools ?? {})];
			const bearings = words.map((w) => Math.atan2(WAY_AIMS[w][0] - x0, WAY_AIMS[w][2] - z0));
			for (let i = 0; i < bearings.length; i++)
				for (let j = i + 1; j < bearings.length; j++) {
					const apart = Math.abs(
						Math.atan2(Math.sin(bearings[i] - bearings[j]), Math.cos(bearings[i] - bearings[j]))
					);
					expect(apart, `${words[i]} ${words[j]}`).toBeGreaterThan(0.05);
				}
		}
	});
});

describe('running up the car as it comes down', () => {
	const way = runWay(`run:${WRECK_WAY}`);
	const along = (k: number) => way.pointOn(way.length * k).at;

	it('is where the way is once the car is down', () => {
		for (const k of [0.2, 0.4, 0.6])
			expect(onFallingCar(along(k), WRECK.angle)).toEqual(
				along(k).map((v) => expect.closeTo(v, 6))
			);
	});

	it('carries the feet with the car: on its floor, higher the less it has come down', () => {
		// a point on the aisle, half way up the front car
		const [x, y, z] = along(0.4);
		const [u, , s] = gridOf([x, y, z]);
		expect(Math.abs(s - RAIL.s)).toBeLessThan(1);
		expect(u).toBeLessThan(WRECK.pivot);
		const level = gridOf(onFallingCar([x, y, z], 0));
		const half = gridOf(onFallingCar([x, y, z], WRECK.angle / 2));
		// level: on the floor of the car as it stood on its rail
		expect(level[1]).toBeGreaterThan(TRAIN_FLOOR);
		expect(level[1]).toBeLessThan(TRAIN_FLOOR + 2);
		expect(level[1]).toBeGreaterThan(half[1]);
		expect(half[1]).toBeGreaterThan(y);
	});

	it('leaves alone the second car, which does not move, and ground well off the car', () => {
		const inSecond = streetPoint(RAIL.s, WRECK.pivot + 10, TRAIN_FLOOR + 0.9);
		expect(onFallingCar(inSecond, 0)).toEqual(inSecond);
		const aside = streetPoint(RAIL.s + 20, -60, 1.6);
		expect(onFallingCar(aside, 0)).toEqual(aside);
	});
});
