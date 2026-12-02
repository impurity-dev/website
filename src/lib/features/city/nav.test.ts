import { describe, expect, it } from 'vitest';
import { allPodCells } from './pods';
import { portalCells } from './portals';
import { wardCells } from './spires';
import {
	allLegs,
	clear,
	findLandmark,
	LANDMARKS,
	landmarkNames,
	lengthOfLeg,
	pointAt,
	route,
	secondsFor,
	SPEED,
	WALKABLE
} from './nav';

describe('where you can go', () => {
	it('knows a ward, a door and its building by name, however it is typed', () => {
		expect(findLandmark('edge')?.id).toBe('plaza:edge');
		expect(findLandmark('Service Row')?.id).toBe('plaza:service-row');
		expect(findLandmark('about')?.id).toBe('door:about');
		expect(findLandmark('the registry')?.id).toBe('door:about');
		expect(findLandmark('platform-works')?.id).toBe('door:skills');
		expect(findLandmark('nowhere')).toBeUndefined();
		expect(landmarkNames()).toEqual(
			expect.arrayContaining(['harbour', 'edge', 'service-row', 'about', 'skills'])
		);
	});

	it('has a way from every walkable landmark to every other, and back the same length', () => {
		const ids = LANDMARKS.filter((l) => l.kind === 'door' || WALKABLE.includes(l.ward)).map(
			(l) => l.id
		);
		for (const a of ids)
			for (const b of ids) {
				const there = route(a, b);
				expect(there, `${a} to ${b}`).toBeDefined();
				const back = route(b, a)!;
				const [l1, l2] = [there!, back].map((legs) =>
					legs.reduce((n, leg) => n + lengthOfLeg(leg), 0)
				);
				expect(Math.abs(l1 - l2)).toBeLessThan(0.01);
			}
		expect(route('plaza:edge', 'plaza:edge')).toEqual([]);
		// the wards beyond the Cache Market have no way yet
		expect(route('plaza:edge', 'plaza:ledger-quarter')).toBeUndefined();
	});

	it('joins its legs end to end, and keeps each way under a walk you would bear', () => {
		for (const link of [
			'plaza:harbour',
			'plaza:edge',
			'plaza:service-row',
			'door:about',
			'door:skills'
		]) {
			for (const to of ['plaza:harbour', 'plaza:service-row', 'door:skills']) {
				const legs = route(link, to)!;
				legs.forEach((leg, i) => {
					if (i === 0) return;
					const [end, start] = [legs[i - 1].points.at(-1)!, leg.points[0]];
					expect(Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2])).toBeLessThan(
						14
					);
				});
				expect(secondsFor(legs), `${link} to ${to}`).toBeLessThan(40);
			}
		}
		// running is faster, but a ride is the same either way
		const legs = route('plaza:harbour', 'plaza:service-row')!;
		expect(secondsFor(legs, true)).toBeLessThan(secondsFor(legs));
		expect(SPEED.run).toBeGreaterThan(SPEED.walk);
	});

	it('goes nowhere through anything: every walk and ride clears every cell by a body’s width', () => {
		const bad = allLegs()
			.filter((leg) => leg.kind !== 'deck')
			.filter((leg) => !clear(leg.points, 2.4));
		expect(bad.map((leg) => leg.points[0])).toEqual([]);
	});

	it('keeps clear of the pods, the doors and the spires by its own count, not only the finder’s', () => {
		// a second, plainer way of asking: every cell in a bucket, and the nearest in the buckets round a point
		const buckets = new Map<string, number[][]>();
		const put = (at: number[]) => {
			const k = at.map((v) => Math.floor(v / 4)).join();
			buckets.set(k, [...(buckets.get(k) ?? []), at]);
		};
		for (const ward of WALKABLE) wardCells(ward).forEach((c) => put(c.at));
		[...allPodCells(), ...portalCells()].forEach((c) => put(c.at));
		let nearest = Infinity;
		for (const leg of allLegs().filter((l) => l.kind !== 'deck')) {
			for (let i = 1; i < leg.points.length; i++) {
				const [a, b] = [leg.points[i - 1], leg.points[i]];
				const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2);
				for (let s = 0; s <= steps; s++) {
					const p = [0, 1, 2].map((k) => a[k] + ((b[k] - a[k]) * s) / steps);
					const [bx, by, bz] = p.map((v) => Math.floor(v / 4));
					for (let x = -1; x <= 1; x++)
						for (let y = -1; y <= 1; y++)
							for (let z = -1; z <= 1; z++)
								for (const c of buckets.get([bx + x, by + y, bz + z].join()) ?? [])
									nearest = Math.min(nearest, Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]));
				}
			}
		}
		expect(nearest).toBeGreaterThan(2);
	});

	it('says where you are along a way, and when you have got there', () => {
		const legs = route('plaza:harbour', 'plaza:edge')!;
		const total = legs.reduce((n, leg) => n + lengthOfLeg(leg), 0);
		const start = pointAt(legs, 0);
		expect(start.at).toEqual(legs[0].points[0]);
		expect(start.done).toBe(false);
		const middle = pointAt(legs, total / 2);
		expect(middle.leg).toBeGreaterThanOrEqual(0);
		expect(middle.done).toBe(false);
		const end = pointAt(legs, total + 5);
		expect(end.done).toBe(true);
		expect(end.at).toEqual(legs.at(-1)!.points.at(-1));
	});
});
