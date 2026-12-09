/**
 * What goes about the city: cars along the roads between its wards (up on their decks), and
 * boats on the open water round it (ferries lit from end to end, barges, small craft with a
 * lamp). Pure.
 */
import { rng } from '$lib/engine/shared/rng';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { CELL } from '$lib/engine/voxels/lattice';
import type { Mover, Part } from '$lib/engine/voxels/movers';
import { Material } from '$lib/engine/voxels/town';
import { siteAxis, STREET_SITE } from '$lib/kit/atlas';
import { lengthOf, type Street } from './plan';
import { CLEAR, deckPoint } from './streets';

/** A car seen from far off: a body, and lamps big enough to be seen across the water. */
const CAR: readonly Part[] = [
	{ at: [0, 1, 0], size: [6, 1.6, 3], material: Material.Awning },
	{ at: [3.1, 1, 0], size: [0.8, 1.1, 2.6], material: Material.Screen },
	{ at: [-3.1, 1.1, 0], size: [0.8, 0.9, 2.6], material: Material.TailLight }
];

/** How far apart the cars on a road are, and how far each way's lane is from the road's middle. */
const SPACING = 38;
const LANE = CELL * 1.6;

/** Cars both ways along each road of `streets` (those that are roads or the bridge). */
export const roadCars = (streets: readonly Street[]): Mover[] => {
	const random = rng(53);
	return streets
		.filter((street) => street.kind === 'street')
		.flatMap((street) => {
			const total = lengthOf(street.path);
			const [from, to] = [CLEAR + 4, total - CLEAR - 4];
			if (to - from < 20) return [];
			return ([1, -1] as const).flatMap((way) => {
				const points: Vec3Tuple[] = [];
				for (let d = from; d <= to; d += 8) {
					const {
						at: [x, y, z],
						across: [nx, nz]
					} = deckPoint(street, d);
					points.push([x + nx * LANE * way, y + CELL * 0.6, z + nz * LANE * way]);
				}
				if (way < 0) points.reverse();
				const speed = 12 + random() * 8;
				const cars = Math.max(1, Math.floor((to - from) / SPACING));
				return Array.from({ length: cars }, (_, i) => ({
					way: points,
					speed,
					from: ((i + random() * 0.6) / cars) * (to - from),
					seed: random(),
					parts: CAR
				}));
			});
		});
};

/** How high the open sea lies: under the town's ground and the city's feet. */
export const WATER = -0.6;

/** The wake behind a boat: thinning strips of broken water. */
const wake = (long: number, wide: number): Part[] =>
	[1, 2, 3].map((k) => ({
		at: [-long * (0.5 + k * 0.42), 0.1, 0],
		size: [long * 0.34, 0.12, wide * (1 - k * 0.22)],
		material: Material.Paint
	}));

const FERRY: readonly Part[] = [
	{ at: [0, 1.8, 0], size: [34, 3.2, 10], material: Material.Metal },
	{ at: [19, 1.8, 0], size: [5, 3.2, 6], material: Material.Metal },
	...[-10, -4, 2, 8].map((ahead): Part => ({
		at: [ahead, 5, 0],
		size: [4.2, 2.4, 8.4],
		material: Material.Warm
	})),
	{ at: [-1, 6.8, 0], size: [27, 1, 9], material: Material.Roof },
	{ at: [6, 9.2, 0], size: [5, 3.6, 5], material: Material.Cool },
	{ at: [-9, 10, 0], size: [1.4, 5, 1.4], material: Material.TailLight },
	...wake(34, 9)
];

const BARGE: readonly Part[] = [
	{ at: [0, 1.4, 0], size: [30, 2.4, 11], material: Material.Trim },
	...[-8, 0, 8].map((ahead): Part => ({
		at: [ahead, 4.4, 0],
		size: [7, 3.4, 8],
		material: Material.Awning
	})),
	{ at: [-13, 5.5, 0], size: [3, 5, 6], material: Material.Warm },
	...wake(30, 9)
];

const SKIFF: readonly Part[] = [
	{ at: [0, 1, 0], size: [9, 1.6, 4], material: Material.Metal },
	{ at: [-1.5, 2.6, 0], size: [3, 1.6, 3], material: Material.Glass },
	{ at: [3.5, 3, 0], size: [1.3, 1.3, 1.3], material: Material.Screen },
	...wake(9, 3.4)
];

/** A point of the water by where the street stands: `along` its way (under 0 toward the city), `across` it. */
const water = (along: number, across: number): Vec3Tuple => {
	const [ax, az] = siteAxis(STREET_SITE);
	const [x, , z] = STREET_SITE.origin;
	return [x + ax * along - az * across, WATER, z + az * along + ax * across];
};

/**
 * The lanes boats keep to, all on open water: three between the quay of the town on the way in
 * and the city, one north of the causeway past the harbour's front and one south of it.
 */
export const LANES: readonly (readonly Vec3Tuple[])[] = [
	[water(-250, 170), water(-250, 1500)],
	[water(-370, 1500), water(-370, 170)],
	[water(-500, 180), water(-500, 1400)],
	[
		[-760, WATER, 130],
		[-760, WATER, 370]
	],
	[
		[-870, WATER, -90],
		[-870, WATER, -640]
	]
];

export const boats = (): Mover[] => {
	const random = rng(61);
	const fleet = [FERRY, SKIFF, BARGE, SKIFF];
	return LANES.flatMap((way, lane) => {
		const count = lane < 3 ? 5 : 3;
		const long = lengthOf(way);
		const speed = 5 + random() * 5;
		return Array.from({ length: count }, (_, i) => ({
			way,
			speed,
			from: ((i + random() * 0.5) / count) * long,
			seed: random(),
			parts: fleet[(i + lane) % fleet.length],
			// they ride the swell
			bob: 0.35
		}));
	});
};
