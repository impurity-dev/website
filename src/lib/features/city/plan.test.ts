import { describe, expect, it } from 'vitest';
import { MACHINES, WALKS, WARDS } from '$lib/features/topology';
import {
	BAY,
	faceOf,
	MEGALITH,
	BUILDINGS,
	PITCH,
	PLACES,
	STOPS,
	STREETS,
	WARD,
	along,
	lengthOf,
	neighbours,
	placeOf,
	route
} from './plan';

describe('the city plan', () => {
	it('places every ward, clear of the others', () => {
		expect(PLACES).toHaveLength(WARDS.length);
		for (const a of PLACES)
			for (const b of PLACES) {
				if (a === b) continue;
				const apartX = Math.abs(a.centre[0] - b.centre[0]) >= WARD.width;
				const apartZ = Math.abs(a.centre[2] - b.centre[2]) >= WARD.depth;
				expect(apartX || apartZ, `${a.id} and ${b.id}`).toBe(true);
			}
		// a road's width between neighbours
		expect(PITCH.x - WARD.width).toBeGreaterThan(16);
		expect(PITCH.z - WARD.depth).toBeGreaterThan(16);
	});

	it('gives every machine a bay on the face of its ward’s megalith, once, clear of the others', () => {
		expect(BUILDINGS.map((b) => b.machine).sort()).toEqual(MACHINES.map((m) => m.id).sort());
		for (const b of BUILDINGS) {
			const ward = placeOf(b.ward);
			// on the west face, within its width, and under the top
			expect(b.at[0]).toBeCloseTo(ward.centre[0] - faceOf(b.ward) - 0.4);
			expect(Math.abs(b.at[2] - ward.centre[2]) + b.size / 2).toBeLessThanOrEqual(MEGALITH.half);
			expect(b.at[1] + b.size / 2).toBeLessThan(ward.height);
		}
		for (const a of BUILDINGS)
			for (const b of BUILDINGS) {
				if (a === b || a.ward !== b.ward) continue;
				const clear =
					Math.abs(a.at[2] - b.at[2]) >= BAY.size + 2 ||
					Math.abs(a.at[1] - b.at[1]) >= BAY.size + 2;
				expect(clear, `${a.machine} and ${b.machine}`).toBe(true);
			}
	});

	it('makes every megalith vast, and the tower colossal', () => {
		for (const w of PLACES.filter((p) => p.id !== 'harbour' && p.id !== 'tower'))
			expect(w.height, w.id).toBeGreaterThanOrEqual(100);
		const tall = Math.max(...PLACES.filter((p) => p.id !== 'tower').map((p) => p.height));
		expect(placeOf('tower').height).toBeGreaterThan(tall * 1.5);
		// open sea between neighbours: wider than a megalith's shore
		expect(PITCH.x - MEGALITH.shore * 2).toBeGreaterThan(100);
	});

	it('runs the main road west to east in the order a request travels', () => {
		const x = (id: Parameters<typeof placeOf>[0]) => placeOf(id).centre[0];
		expect(x('harbour')).toBeLessThan(x('edge'));
		expect(x('edge')).toBeLessThan(x('service-row'));
		expect(x('service-row')).toBeLessThan(x('cache-market'));
		expect(x('cache-market')).toBeLessThan(x('ledger-quarter'));
		expect(x('west-bank')).toBeGreaterThan(x('bridgehead'));
		expect(placeOf('tower').centre[2]).toBeGreaterThan(0);
	});

	it('has a street for every link between wards and every walk, joining the wards it names', () => {
		for (const walk of WALKS) {
			const [a, b] = walk.between;
			expect(
				STREETS.some((s) => (s.from === a && s.to === b) || (s.from === b && s.to === a)),
				`${a} - ${b}`
			).toBe(true);
		}
		for (const s of STREETS) {
			expect(s.path[0]).toEqual(placeOf(s.from).centre);
			expect(s.path.at(-1)).toEqual(placeOf(s.to).centre);
			expect(lengthOf(s.path)).toBeGreaterThan(0);
		}
	});

	it('finds points along a path', () => {
		const path = route('edge', 'service-row');
		expect(along(path, 0)).toEqual(path[0]);
		expect(along(path, lengthOf(path))).toEqual(path.at(-1));
		expect(along(path, lengthOf(path) / 2)[0]).toBeCloseTo((path[0][0] + path[1][0]) / 2);
	});

	it('has a stop for every ward, wide and narrow, looking at its ward from outside it', () => {
		expect(STOPS).toHaveLength(WARDS.length);
		for (const stop of STOPS) {
			const ward = placeOf(stop.ward);
			for (const pose of [stop.wide, stop.narrow]) {
				// the camera is not inside the ward's buildings
				const inside =
					Math.abs(pose.position[0] - ward.centre[0]) < WARD.width / 2 &&
					Math.abs(pose.position[2] - ward.centre[2]) < WARD.depth / 2;
				expect(inside, stop.ward).toBe(false);
				expect(pose.position[1]).toBeGreaterThan(0);
			}
			// a narrow screen stands further back
			const away = (p: { position: number[] }) =>
				Math.hypot(p.position[0] - ward.centre[0], p.position[2] - ward.centre[2]);
			expect(away(stop.narrow)).toBeGreaterThan(away(stop.wide));
		}
	});

	it('lets you walk only to the next ward along a street, and to the west only in the Blackout', () => {
		expect(neighbours('harbour')).toEqual(['edge']);
		expect(neighbours('bridgehead')).toEqual(['canals']);
		expect(neighbours('bridgehead', true).sort()).toEqual(['canals', 'west-bank']);
		expect(neighbours('edge').sort()).toEqual(['harbour', 'service-row']);
	});
});
