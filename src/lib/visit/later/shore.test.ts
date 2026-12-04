import { describe, expect, it } from 'vitest';
import { EYE_HEIGHT, GROUND, plazaOf } from '$lib/visit/city/realm/nav';
import { Kind } from '$lib/engine/voxels/lattice';
import {
	distanceTo,
	EYES,
	FEET,
	HARBOUR,
	pointOn,
	SHORE,
	SHORE_IDS,
	SHORE_LENGTH,
	CAUSEWAY_START,
	shoreCells,
	walkToward
} from './shore';
import { allCoverCells, OUTSIDE, STATIONS } from './approach';
import { seededRandom } from '$lib/test/random';
import { SPOTS } from '$lib/visit/street/roam';
import { STREET_FEET } from '$lib/visit/street/street';

describe('the causeway outside the city', () => {
	it('ends at the harbour’s own plaza, at the city’s own height of feet and eyes', () => {
		HARBOUR.forEach((v, i) => expect(v).toBeCloseTo(plazaOf('harbour')[i]));
		expect([FEET, EYES]).toEqual([GROUND, EYE_HEIGHT]);
	});

	it('runs from the arcade’s door down the street, past every place to the harbour, in that order', () => {
		const marks = SHORE_IDS.map(distanceTo);
		marks.slice(1).forEach((m, i) => expect(m).toBeGreaterThan(marks[i]));
		expect(distanceTo('harbour')).toBe(SHORE_LENGTH);
		for (const id of SHORE_IDS) expect(pointOn(distanceTo(id)).at).toEqual(SHORE[id]);
	});

	it('is ground under every step of it: no gap in the deck from the landing to the harbour’s rock', () => {
		const cells = shoreCells();
		for (let s = CAUSEWAY_START; s < SHORE_LENGTH - 30; s += 2) {
			const { at } = pointOn(s);
			const under = cells.some(
				(c) =>
					Math.hypot(c.at[0] - at[0], c.at[2] - at[2]) < 1.6 &&
					c.at[1] < at[1] &&
					c.at[1] > at[1] - 2
			);
			expect(under, `at ${s}`).toBe(true);
		}
		expect(cells.some((c) => c.kind === Kind.Road)).toBe(true);
		// and it is drawn, with the rest of what stands on the water
		const drawn = new Set(allCoverCells(seededRandom(1)).map((c) => c.at.join()));
		expect(cells.every((c) => drawn.has(c.at.join()))).toBe(true);
	});

	it('is where every stand of the opening is: you only ever stand on it', () => {
		const onIt = (p: number[]) =>
			SHORE_IDS.some((id) => Math.hypot(SHORE[id][0] - p[0], SHORE[id][2] - p[2]) < 0.01);
		for (const spot of SPOTS) {
			expect(onIt(OUTSIDE[spot].position), spot).toBe(true);
			// the eyes over the feet, on the street's road
			expect(OUTSIDE[spot].position[1]).toBeCloseTo(STREET_FEET + EYES);
		}
		for (const station of STATIONS) expect(onIt(station.position)).toBe(true);
	});

	it('is walked at a pace, never further than asked, either way', () => {
		const there = distanceTo('pylon');
		let walk = { s: 0, walked: 0 };
		walk = walkToward(walk, there, 1, 20);
		expect(walk).toEqual({ s: 20, walked: 20 });
		for (let i = 0; i < 100; i++) walk = walkToward(walk, there, 1, 20);
		expect(walk.s).toBe(there);
		walk = walkToward(walk, 0, 0.5, 20);
		expect(walk.s).toBe(there - 10);
		expect(walk.walked).toBeCloseTo(there + 10);
	});
});
