/**
 * The train over the rail: when it comes by (`trainAt`, 40 to 60 seconds apart, never the same
 * gap twice) and its cubes, built once over the street for the shader to carry along. Pure.
 */
import { Blocks, Material } from '$lib/engine/voxels/town';
import { HALF, RAIL, FINE, putter, box } from './layout';
import { rail } from './furniture';

/**
 * The train over the rail: three cars, how fast it crosses, and how long between one and the
 * next (40 to 60 seconds, never the same twice). Where it is, is worked out here and the
 * shader moves its cubes there (`trainAt`).
 */
export const TRAIN = {
	cars: 3,
	car: 16.5,
	gap: 1.5,
	speed: 48,
	every: [40, 60],
	first: 14
} as const;

/** The train's length, end to end. */
const TRAIN_LENGTH = TRAIN.cars * TRAIN.car + (TRAIN.cars - 1) * TRAIN.gap;

/** How far it is carried either side of the street: out past the city that hides it. */
const TRAIN_REACH = HALF + 40;

/**
 * Where the train is `t` seconds into the visit, as how far it is moved across the street from
 * where it was built (centred over the street), or nothing between trains. Each pass is seeded
 * by its number, so it is the same for the same moment.
 */
export const trainAt = (t: number): number | undefined => {
	const span = 2 * (TRAIN_REACH + TRAIN_LENGTH / 2);
	const crossing = span / TRAIN.speed;
	let start = TRAIN.first;
	for (let n = 0; start <= t; n++) {
		if (t < start + crossing) {
			const way = n % 2 ? -1 : 1;
			return way * ((t - start) * TRAIN.speed - span / 2);
		}
		const h = Math.sin(n * 91.7 + 3.1) * 43758.5;
		start += crossing + TRAIN.every[0] + (h - Math.floor(h)) * (TRAIN.every[1] - TRAIN.every[0]);
	}
	return undefined;
};

/** The train, built centred over the street; the shader carries it along the rail. */
export const train = (blocks: Blocks) => {
	const put = putter(blocks, 0.43, RAIL.y + 8);
	const bottom = RAIL.y + 1.5;
	for (let c = 0; c < TRAIN.cars; c++) {
		const u0 = -TRAIN_LENGTH / 2 + c * (TRAIN.car + TRAIN.gap);
		const u1 = u0 + TRAIN.car;
		// a lit band of windows down each side (first, so they keep their slots), then the body
		for (let u = u0 + 1.5; u < u1 - 1.5; u += FINE)
			for (const s of [RAIL.s - 1.5 + FINE / 2, RAIL.s + 2.25 - FINE / 2])
				for (const y of [bottom + 2.25, bottom + 3])
					if (Math.floor((u - u0) / 1.5) % 3 !== 2)
						blocks.add(u, y, s, FINE, Material.TrainLit, 0.43, 0.5);
		// a lit stripe along each side under the windows, and a lamp at each end of the train
		for (let u = u0 + FINE / 2; u < u1; u += FINE)
			for (const s of [RAIL.s - 1.5 + FINE / 2, RAIL.s + 2.25 - FINE / 2])
				blocks.add(u, bottom + 0.75, s, FINE, Material.TrainLit, 0.43, 0.5);
		for (const u of [-TRAIN_LENGTH / 2 + FINE / 2, TRAIN_LENGTH / 2 - FINE / 2])
			if (u > u0 && u < u1)
				for (const s of [RAIL.s - 0.375, RAIL.s + 1.125])
					blocks.add(u, bottom + 1.5, s, FINE, Material.TrainLit, 0.43, 0.5);
		box(
			put,
			[u0, u1],
			[bottom, bottom + 5.25],
			// clear of the posts for the wires, on the rail's near edge
			[RAIL.s - 1.5, RAIL.s + 2.25],
			Material.Train,
			FINE,
			true
		);
	}
};
