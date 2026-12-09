/**
 * The holograms over the town on the way in: slim ones standing up out of its streets, under
 * your eyes (the city is seen over them), turned toward you as you come. Bent with the line.
 * Pure.
 */
import type { Rgb } from '$lib/content/locations';
import type { Hologram } from '$lib/engine/effects/holograms';
import { FLOOR, LINE, RAIL, STREET_FRAME } from './layout';
import { onLine } from './line';

const TINTS: readonly Rgb[] = [
	[1, 0.15, 0.65],
	[0.1, 0.85, 1],
	[1, 0.62, 0.08],
	[0.55, 0.25, 1],
	[0.15, 1, 0.55]
];

/** How far apart along the way, and how high their middles stand. */
const EVERY = 130;

export const townHolograms = (): Hologram[] => {
	const hung: Hologram[] = [];
	const { x, z } = STREET_FRAME;
	for (let u = LINE.tunnel + 90, i = 0; u < LINE.start; u += EVERY, i++) {
		const d = [36, 62, 112, 150][i % 4];
		const [bu, , bs] = onLine([u, FLOOR, RAIL.s - d]);
		hung.push({
			at: STREET_FRAME.at([bu, FLOOR + 11, bs]),
			// back up the line toward whoever is coming, and a little toward it
			facing: [-x[0] + z[0] * 0.7, -x[2] + z[2] * 0.7],
			wide: 7,
			high: 12,
			tint: TINTS[i % TINTS.length]
		});
	}
	return hung;
};
