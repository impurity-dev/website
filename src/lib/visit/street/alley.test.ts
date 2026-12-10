import { describe, expect, it } from 'vitest';
import { Blocks, Material } from '$lib/engine/voxels/town';
import { ALLEY, ALLEY_DOOR, ALLEY_LAMP, alley } from './alley';
import { FIXED_LIGHTS } from './lights';
import { FLOOR, streetPoint } from './layout';

const blocks = (() => {
	const b = new Blocks([0, FLOOR, 0]);
	alley(b);
	return b.out;
})();
const inside = blocks.filter((b) => b.at[0] > ALLEY.u0 && b.at[0] < ALLEY.u1);

describe('the chase’s alley', () => {
	it('closes in overhead: something over the way along most of it', () => {
		let covered = 0;
		let all = 0;
		for (let u = ALLEY.u0 + 1; u < ALLEY.u1 - 1; u += 1.5) {
			all++;
			if (
				inside.some(
					(b) =>
						Math.abs(b.at[0] - u) < 1.5 &&
						b.at[1] > ALLEY.over &&
						b.at[2] > ALLEY.north + 1 &&
						b.at[2] < ALLEY.s + 1.5
				)
			)
				covered++;
		}
		expect(covered / all).toBeGreaterThan(0.5);
	});

	it('keeps everything low to its walls, clear of the way', () => {
		const low = inside.filter((b) => b.at[1] < ALLEY.over);
		expect(low.length).toBeGreaterThan(50);
		for (const b of low)
			expect(Math.abs(b.at[2] - ALLEY.s) - b.size / 2).toBeGreaterThanOrEqual(ALLEY.clear - 0.4);
	});

	it('has one failing lamp, and eyes in a dark doorway', () => {
		const lamp = streetPoint(ALLEY_LAMP.s, ALLEY_LAMP.u, ALLEY_LAMP.y - 0.5);
		const lit = FIXED_LIGHTS.filter((l) => Math.hypot(l.at[0] - lamp[0], l.at[2] - lamp[2]) < 2);
		expect(lit).toHaveLength(1);
		expect(lit[0].moves).toBe('stutter');
		const eyes = blocks.filter((b) => b.material === Material.Watching);
		expect(eyes.length).toBeGreaterThan(1);
		for (const e of eyes) expect(Math.abs(e.at[0] - ALLEY_DOOR.u)).toBeLessThan(2);
		expect(
			blocks.some((b) => b.material === Material.Void && Math.abs(b.at[0] - ALLEY_DOOR.u) < 2)
		).toBe(true);
	});
});
