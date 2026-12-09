/**
 * The street's adverts that are not neon words: framed screens on the buildings, their pictures
 * always moving, and tall holograms standing in the air by the shopfronts and alley mouths. Pure.
 */
import type { Rgb } from '$lib/content/locations';
import type { Hologram } from '$lib/engine/effects/holograms';
import { Material, type Blocks } from '$lib/engine/voxels/town';
import { ALLEYS, DARK } from './alleys';
import { box, FINE, FLOOR, HALF, putter, STREET_FRAME } from './layout';

/** A screen on a wall: where along the street and which side, how high its foot, and its size. */
export type Billboard = { s: number; side: 1 | -1; y: number; long: number; high: number };

const board = (s: number, side: 1 | -1, y: number, long = 6, high = 9): Billboard => ({
	s,
	side,
	y,
	long,
	high
});

export const BILLBOARDS: readonly Billboard[] = [
	board(9, -1, 24, 9, 12),
	board(44, 1, 21),
	board(56, -1, 30, 7.5, 12),
	board(78, 1, 24, 12, 7.5),
	board(96, -1, 18, 9, 12),
	board(110, 1, 21, 10.5, 7.5),
	board(122, -1, 27, 12, 15),
	board(139.5, 1, 18),
	board(150, -1, 18, 9, 6),
	board(163.5, -1, 24, 7.5, 12),
	board(174, 1, 27, 12, 9),
	board(190.5, -1, 21, 9, 13.5),
	board(198, 1, 18, 7.5, 10.5)
];

export const billboards = (blocks: Blocks) =>
	BILLBOARDS.forEach(({ s, side, y, long, high }, i) => {
		const put = putter(blocks, 0.03 + i * 0.071, FLOOR + y + high);
		const at = (d: number) => side * (HALF - d);
		const [y0, y1] = [FLOOR + y, FLOOR + y + high];
		// the picture a cube out from the wall, and a dark frame round it
		box(put, [at(FINE), at(FINE * 2)], [y0, y1], [s, s + long], Material.Billboard);
		for (const edge of [y0 - FINE, y1])
			box(
				put,
				[at(0), at(FINE * 2)],
				[edge, edge + FINE],
				[s - FINE, s + long + FINE],
				Material.Trim
			);
		for (const end of [s - FINE, s + long])
			box(put, [at(0), at(FINE * 2)], [y0, y1], [end, end + FINE], Material.Trim);
	});

const TINTS: readonly Rgb[] = [
	[1, 0.15, 0.65],
	[0.1, 0.85, 1],
	[1, 0.62, 0.08],
	[0.55, 0.25, 1],
	[0.15, 1, 0.55]
];

/** A hologram at `s` along the street and `u` across it, turned toward whoever comes up it. */
const standing = (s: number, u: number, y: number, wide: number, high: number, i: number) => {
	const { z, x } = STREET_FRAME;
	const lean = Math.sign(u) * 0.35;
	return {
		at: STREET_FRAME.at([u, FLOOR + y, s]),
		facing: [-z[0] + x[0] * lean, -z[2] + x[2] * lean] as const,
		wide,
		high,
		tint: TINTS[i % TINTS.length]
	};
};

export const streetHolograms = (): Hologram[] => [
	standing(52, -(HALF - 3), 17, 4.5, 8, 0),
	standing(98, HALF - 3.5, 15, 5, 9, 1),
	standing(150, -(HALF - 4), 18, 6, 11, 3),
	standing(176, HALF - 4, 16, 5, 9, 2),
	standing(204, -(HALF - 5), 20, 6, 12, 4),
	// one over each alley's mouth, but the dark one
	...ALLEYS.filter((a) => a !== DARK).map((a, i) =>
		standing(a.s + a.wide / 2, a.side * (HALF - 1.5), a.high + 3.5, 3.5, 5, i + 2)
	)
];
