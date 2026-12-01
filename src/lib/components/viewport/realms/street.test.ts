import { describe, expect, it } from 'vitest';
import { seededRandom } from '$lib/test/random';
import { DISTRICTS } from '../../hunt/districts';
import { generateStreetVoxels, landmarkVoxels, LEG, REACH, SPREAD, streetRig } from './street';

describe('a district’s streets', () => {
	it('stand every landmark apart from the others at its fork', () => {
		for (const district of DISTRICTS) {
			for (const fork of district.forks) {
				const spans = fork.ways.map((way) => {
					const xs = landmarkVoxels(way.landmark, [SPREAD[way.side], 0, 0], [1, 1, 1]).map(
						(v) => v.p[0]
					);
					return [Math.min(...xs), Math.max(...xs)];
				});
				spans.sort((a, b) => a[0] - b[0]);
				for (let i = 1; i < spans.length; i++)
					expect(spans[i][0], district.name).toBeGreaterThan(spans[i - 1][1]);
			}
		}
	});

	it('walk the camera one fork further each step, short of what it is looking at', () => {
		for (let step = 0; step < 3; step++) {
			expect(streetRig(step, 0).position[2]).toBe(step * LEG);
			expect(streetRig(step, 0).target[2]).toBe(step * LEG + REACH);
		}
		expect(REACH).toBeLessThan(LEG);
	});

	it('stay small enough to draw, and are the same for the same seed', () => {
		for (const district of DISTRICTS) {
			const build = () => generateStreetVoxels(district, [0.2, 0.8, 1], seededRandom(3));
			expect(build().length).toBeLessThan(20_000);
			expect(build()).toEqual(build());
		}
	});
});
