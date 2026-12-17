import { describe, expect, it } from 'vitest';
import { Material } from '#lib/engine/voxels/town';
import { BREACH } from '#lib/visit/street/alive';
import { FLOOR, GATE, streetBlocks } from '#lib/visit/street/street';
import { ALLEY } from '#lib/visit/street/plunge';
import { integration } from '#lib/test/integration';

describe('the alley behind the shutter', () => {
	integration(
		'is a clear corridor through the gate’s body and the city beyond, floored and roofed',
		() => {
			const blocks = streetBlocks();
			const inside = blocks.filter(
				({ at: [u, y, s] }) =>
					Math.abs(u) < ALLEY.half - 0.01 &&
					y < FLOOR + ALLEY.high - 0.01 &&
					s < GATE.s - 1 &&
					s > ALLEY.end
			);
			// nothing stands in it but its own floor (with the painted line) and the strips of light under its roof
			for (const b of inside)
				expect(
					b.at[1] < FLOOR + BREACH.floor || b.material === Material.Cool,
					`${b.material} at ${b.at}`
				).toBe(true);
			expect(inside.length).toBeGreaterThan(300);
			// a roof over it and walls either side, up out of the floor's reach
			const roof = blocks.filter(
				({ at: [u, y, s] }) =>
					Math.abs(u) < ALLEY.half &&
					y > FLOOR + ALLEY.high &&
					s < GATE.s - 1 &&
					s > ALLEY.end
			);
			expect(roof.length).toBeGreaterThan(300);
			const walls = blocks.filter(
				({ at: [u, y, s] }) =>
					Math.abs(u) > ALLEY.half &&
					Math.abs(u) < ALLEY.half + 1.6 &&
					y > FLOOR + 1 &&
					s < GATE.s - 1 &&
					s > ALLEY.end
			);
			expect(walls.length).toBeGreaterThan(300);
			// the shutter's own slats are still across its mouth
			const slats = blocks.filter(
				({ at: [u, y, s], material }) =>
					Math.abs(u) < GATE.shutter.half &&
					s > GATE.s - 1 &&
					s < GATE.s &&
					y < FLOOR + GATE.shutter.high &&
					material !== Material.Metal
			);
			expect(slats.length).toBeGreaterThan(50);
		}
	);

	it('drops its floor in two sweeps the shader knows: beyond the edge first, then under you', () => {
		expect(BREACH.edge).toBeLessThan(ALLEY.stop);
		expect(BREACH.end).toBeLessThan(BREACH.edge);
		expect(BREACH.drop).toBeLessThan(ALLEY.run);
		// the far floor is gone before you stop, yours only once you have rocked on the edge
		const farGone = BREACH.drop + (BREACH.edge - BREACH.end) / BREACH.frontFar;
		expect(farGone).toBeLessThan(ALLEY.run);
		expect(BREACH.last).toBeGreaterThan(ALLEY.run + 1);
		expect(BREACH.last + (GATE.s - BREACH.edge) / BREACH.frontNear).toBeLessThan(
			BREACH.last + 3
		);
	});
});
