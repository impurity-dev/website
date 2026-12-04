/**
 * The ground outside the city: the street you land in (its floor is the sea's own, still while
 * calm), then a causeway of stone just over the sea, from the platform at the street's mouth,
 * past the buoy and the three wrecks, to the harbour. Out here you only ever stand and walk on
 * it: going from one place to another is walking along it, never drifting over water.
 * Pure: where you are along it in, where your feet are out.
 */
import { CELL, Cells, Kind, snap, type Cell } from '$lib/engine/voxels/lattice';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { feetAt, LANDING, MOUTH, streetPoint, STREET_FEET } from '$lib/visit/street';

/** The height of the feet over the sea (the city's own ground), and of the eyes over the feet. */
export const FEET = 5.6;
export const EYES = 6.4;
/** Where the city's harbour plaza is: the causeway ends there (a test keeps it so). */
export const HARBOUR: Vec3Tuple = [-624, FEET, -8];

export const SHORE_IDS = [
	'door',
	'stall',
	'mouth',
	'rim',
	'landing',
	'buoy',
	'hull',
	'pylon',
	'wheel',
	'harbour'
] as const;
export type ShoreId = (typeof SHORE_IDS)[number];

/** How far from the landing's middle you step down off the platform, into the street. */
const RIM = 22;

/**
 * The places out here, in order along the way: where the feet stand at each. The street's
 * door, stall and mouth are on its floor; from the platform's rim on, the causeway's deck.
 */
export const SHORE: Record<ShoreId, Vec3Tuple> = {
	door: feetAt('door'),
	stall: feetAt('stall'),
	mouth: streetPoint(0, 0, STREET_FEET),
	rim: streetPoint(RIM - MOUTH, 0, FEET),
	landing: [LANDING[0], FEET, LANDING[2]],
	buoy: [-1045, FEET, 205],
	hull: [-975, FEET, 160],
	pylon: [-925, FEET, 95],
	wheel: [-865, FEET, 35],
	harbour: HARBOUR
};

/** How far along the causeway each place is. */
const MARKS: Record<ShoreId, number> = (() => {
	let along = 0;
	const out = {} as Record<ShoreId, number>;
	SHORE_IDS.forEach((id, i) => {
		if (i) {
			const [a, b] = [SHORE[SHORE_IDS[i - 1]], SHORE[id]];
			along += Math.hypot(b[0] - a[0], b[2] - a[2]);
		}
		out[id] = along;
	});
	return out;
})();

export const distanceTo = (id: ShoreId) => MARKS[id];
export const SHORE_LENGTH = MARKS.harbour;

/** Where the feet are `s` along the causeway, and which way it runs there (on the ground). */
export const pointOn = (s: number): { at: Vec3Tuple; heading: [number, number] } => {
	const along = Math.max(0, Math.min(SHORE_LENGTH, s));
	for (let i = 1; i < SHORE_IDS.length; i++) {
		const [from, to] = [SHORE_IDS[i - 1], SHORE_IDS[i]];
		if (along > MARKS[to] && i < SHORE_IDS.length - 1) continue;
		const [a, b] = [SHORE[from], SHORE[to]];
		const length = MARKS[to] - MARKS[from];
		const t = length ? (along - MARKS[from]) / length : 0;
		const [dx, dz] = [(b[0] - a[0]) / (length || 1), (b[2] - a[2]) / (length || 1)];
		const at: Vec3Tuple = [
			a[0] + (b[0] - a[0]) * t,
			a[1] + (b[1] - a[1]) * t,
			a[2] + (b[2] - a[2]) * t
		];
		return { at, heading: [dx, dz] };
	}
	return { at: [...HARBOUR], heading: [1, 0] };
};

/** A walker on the causeway: how far along, and how far walked in all (for the steps). */
export type Walk = { s: number; walked: number };

/** A step of walking toward `goal` (a distance along), never faster than `pace`. */
export const walkToward = (walk: Walk, goal: number, dt: number, pace: number): Walk => {
	const left = goal - walk.s;
	const step = Math.sign(left) * Math.min(Math.abs(left), pace * dt);
	return { s: walk.s + step, walked: walk.walked + Math.abs(step) };
};

/** How wide the causeway is, in cells either side of its middle. */
const HALF = 2;
/** How wide a landing is where the causeway stops at a place. */
const PAD = 6;

/** Where the causeway starts: at the buoy, out past the city that closes the street in. */
export const CAUSEWAY_START = MARKS.buoy;

/**
 * The causeway as cells: a deck just under the feet, lit along both edges, widening into a pad at
 * each place. It runs from the landing and stops short of the harbour, whose own rock takes over.
 */
export const shoreCells = (): Cell[] => {
	const cells = new Cells();
	const top = FEET - 1.1;
	const end = SHORE_LENGTH - 30;
	for (let s = CAUSEWAY_START; s <= end; s += CELL * 0.6) {
		const { at, heading } = pointOn(s);
		const [nx, nz] = [-heading[1], heading[0]];
		for (let w = -HALF; w <= HALF; w++) {
			const edge = Math.abs(w) === HALF;
			cells.add(
				at[0] + nx * w * CELL,
				top,
				at[2] + nz * w * CELL,
				s / SHORE_LENGTH,
				0.95,
				edge ? Kind.Road : Kind.Rib
			);
		}
	}
	for (const id of SHORE_IDS.slice(SHORE_IDS.indexOf('buoy'), -1)) {
		const [x, , z] = SHORE[id];
		const reach = Math.ceil(PAD / CELL);
		for (let i = -reach; i <= reach; i++)
			for (let j = -reach; j <= reach; j++) {
				const r = Math.hypot(i, j) * CELL;
				if (r > PAD) continue;
				cells.add(
					snap(x) + i * CELL,
					top,
					snap(z) + j * CELL,
					0.5,
					0.95,
					r > PAD - CELL ? Kind.Road : Kind.Rib
				);
			}
	}
	return cells.out;
};
