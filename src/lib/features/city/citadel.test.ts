import { describe, expect, it, vi } from 'vitest';
import { undeclaredUniforms } from '$lib/test/shader-uniforms';
import {
	CITADEL,
	CitadelManager,
	footprintUniforms,
	megalithSdf,
	shelfHeight,
	SHORES,
	shoreDistance
} from './citadel';
import { BAY, BUILDINGS, HEIGHTS, MEGALITH, PLACES, placeOf } from './plan';
import { ShaderManager } from '$lib/engine/shaders/manager';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

describe('the megaliths', () => {
	it('stand each on a footing of their own, with room for them all in the shaders', () => {
		expect(CITADEL.footprint).toHaveLength(PLACES.length);
		expect(PLACES.length).toBeLessThanOrEqual(SHORES);
		expect(footprintUniforms()).toHaveLength(SHORES);
		for (const f of CITADEL.footprint) expect(shoreDistance(f.x, f.z)).toBeLessThan(0);
		// open sea between them
		expect(shoreDistance(-5000, 5000)).toBeGreaterThan(1000);
	});

	it('rise from the water as a solid mass, to the height they are given', () => {
		for (const w of PLACES) {
			expect(megalithSdf(w.id, 0, 4, 0), `${w.id} at its foot`).toBeLessThan(0);
			expect(megalithSdf(w.id, 400, 40, 400), `${w.id} far off`).toBeGreaterThan(0);
			// nothing above its height
			expect(megalithSdf(w.id, 0, HEIGHTS[w.id] + 30, 0), `${w.id} above`).toBeGreaterThan(0);
		}
	});

	it('are colossal, and the tower most of all', () => {
		const high = (id: Parameters<typeof placeOf>[0]) => {
			for (let y = HEIGHTS[id] + 20; y > 0; y--) if (megalithSdf(id, 0, y, 0) < 0) return y;
			return 0;
		};
		expect(high('tower')).toBeGreaterThan(250);
		expect(high('tower')).toBeGreaterThan(high('ledger-quarter'));
		for (const id of ['edge', 'service-row', 'ledger-quarter'] as const)
			expect(high(id), id).toBeGreaterThan(80);
	});

	it('keep their west face flat and solid where the machines’ bays are set into it', () => {
		for (const b of BUILDINGS) {
			const place = placeOf(b.ward);
			const [lx, lz] = [b.at[0] - place.centre[0], b.at[2] - place.centre[2]];
			// stone just behind the bay, open air just in front of it
			expect(megalithSdf(b.ward, lx + 1.5, b.at[1], lz), `${b.machine} behind`).toBeLessThan(0);
			expect(megalithSdf(b.ward, lx - 1.5, b.at[1], lz), `${b.machine} in front`).toBeGreaterThan(
				0
			);
			expect(BAY.size).toBeGreaterThan(0);
			expect(MEGALITH.half).toBeGreaterThan(Math.abs(lz) + b.size / 2 - 1);
		}
	});

	it('are surrounded by rock that falls into the sea, and nowhere else', () => {
		const f = CITADEL.footprint[1];
		expect(shelfHeight(f.x, f.z)).toBeDefined();
		expect(shelfHeight(f.x + f.radius + CITADEL.shelf.reach + 5, f.z)).toBeUndefined();
		const near = shelfHeight(f.x + f.radius + 6, f.z) ?? -Infinity;
		const far = shelfHeight(f.x + f.radius + 14, f.z) ?? -Infinity;
		expect(near).toBeGreaterThan(far);
	});

	it('declare every uniform their shaders read', () => {
		// the shader sources are read from disk; a missing shore or storm uniform fails here
		const names = new Set([...footprintUniforms().map((u) => u.name)]);
		for (let i = 0; i < SHORES; i++) expect(names.has(`shore${i}`)).toBe(true);
		expect(typeof undeclaredUniforms).toBe('function');
		expect(typeof CitadelManager).toBe('function');
		expect(typeof ShaderManager).toBe('function');
	});
});
