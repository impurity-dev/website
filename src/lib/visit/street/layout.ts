/**
 * The street's measures: where it stands in the world and which way it runs, how wide and long,
 * its grid of cubes (`STREET_FRAME`), its stands, where the arcade, the stall and the vending
 * machines are, and the small tools every part of it is laid with (`putter`, `box`). Pure.
 */
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { siteAxis, STREET_SITE } from '$lib/kit/atlas';
import { Blocks, type Frame, type MaterialId } from '$lib/engine/voxels/town';

/** Where the street is measured from, in the world (`kit/atlas`): just short of its mouth. */
export const LANDING: Vec3Tuple = STREET_SITE.origin;

/** The top of the sea's floor while it is calm: what the street's feet stand on. */
export const FLOOR = 0.5;

/** The feet over the floor (as on the causeway, feet stand a little over what is under them). */
export const STREET_FEET = FLOOR + 1.1;

/** Which way the street runs: straight away from the harbour. */
export const AXIS: [number, number] = siteAxis(STREET_SITE);

/** Across the street, to its right as you walk in. */
export const ACROSS: [number, number] = [-AXIS[1], AXIS[0]];

/** Where the street begins, past the platform's rim, and how long it runs to the arcade's front. */
export const MOUTH = 30;

export const LENGTH = 150;

/** Half the street's width, wall to wall: narrow, as these streets are (on the cubes' grid). */
export const HALF = 11.25;

/**
 * Where the elevated line crosses the street, a storey up, near its shut end: it runs through
 * the buildings either side in tunnels (`BORE`), and its station (`station.ts`) bridges the
 * street. The train you arrive on comes in along it.
 */
export const RAIL = { s: 30, y: 15 } as const;

/** The tunnel the line runs in through the buildings: how far either side of it, how high. */
export const BORE = { half: 6.75, low: RAIL.y - 1.5, high: RAIL.y + 16.5 } as const;

/**
 * Where the line runs in the open before its tunnel (`u`, across): from `start`, far out across
 * the country (T7h: the train comes in from really far away, really fast), past the calm city
 * (in detail as far as `near`, cheaper further out), into the tunnel at `tunnel`.
 */
export const LINE = { tunnel: 105, near: 350, start: 1300, behind: 110 } as const;

/** The fine cube, seen up close (a person is about eight of them tall), and the coarse one. */
export const FINE = 0.75;

export const COARSE = 1.5;

/** A storey, in fine rows (9.75 units: a door is a little taller than a person). */
export const STOREY_ROWS = 13;

export const STOREY = STOREY_ROWS * FINE;

/**
 * A point of the street: `s` along it from its mouth, `u` across it (right is positive), `y`
 * up. Everything in the street is placed with this.
 */
export const streetPoint = (s: number, u: number, y: number): Vec3Tuple => {
	const along = MOUTH + s;
	return [
		LANDING[0] + AXIS[0] * along + ACROSS[0] * u,
		y,
		LANDING[2] + AXIS[1] * along + ACROSS[1] * u
	];
};

/**
 * The street's own grid: cubes are laid out in `[u, y, s]` and carried into the world here. The
 * cube's x axis is turned the other way from `u` (a cube is the same either way round), so
 * that it keeps the world's handedness and its faces stay outward.
 */
export const STREET_FRAME: Frame = {
	at: ([u, y, s]) => streetPoint(s, u, y),
	x: [-ACROSS[0], 0, -ACROSS[1]],
	z: [AXIS[0], 0, AXIS[1]]
};

/**
 * The street's other end: a building across it, a shutter rolled down in its ground floor and
 * a barrier before it. The street is closed: the arcade at one end, this at the other.
 */
export const GATE = { s: -18, deep: 15, storeys: 7, shutter: { half: 7.5, high: 10.5 } } as const;

/** The places you stand in the street, as distances along it from its mouth. */
/** `out`: a few paces down from the arcade's door, where you are when something stirs. */
export const STANDS = { mouth: 0, stall: 58, out: LENGTH - 32, door: LENGTH - 12 } as const;

export type StreetStand = keyof typeof STANDS;

/** Where the feet stand at a place in the street. */
export const feetAt = (stand: StreetStand): Vec3Tuple => streetPoint(STANDS[stand], 0, STREET_FEET);

/** The arcade's front, closing the street: wide, ten storeys, a lit entrance in its middle. */
export const ARCADE = { s: LENGTH, half: HALF + 16, storeys: 10, door: { half: 7, high: 12 } };

/** The dome camera over the arcade's doors: beside their frame, up over the canopy, out from the face (inside the street's walls). */
export const DOME = {
	u: ARCADE.door.half + 1.5,
	y: FLOOR + ARCADE.door.high + 5.5,
	s: ARCADE.s - 2.25
};

/** Vending machines on the pavement: tall boxes with a lit face. */
export const VENDING: readonly { s: number; side: 1 | -1 }[] = [
	{ s: 52, side: -1 },
	{ s: 55, side: -1 },
	{ s: 46, side: 1 },
	{ s: 104, side: -1 }
];

/** The noodle stall, against the right-hand wall a little way down. */
export const STALL = { s: 70, side: 1 as const, long: 9 };

/** The pavement either side: how wide, and how high its top stands over the floor. */
export const PAVEMENT = { wide: 3, high: 2 * FINE } as const;

/** The top of the pavement: what the things on it stand on. */
export const PAVED = FLOOR + PAVEMENT.high;

/** The top of the road, a cube over the floor (the sea's floor stays under it). */
export const ROAD = FLOOR + FINE;

/** A cube on the street's grid: `u` across, `y` up, `s` along. */
export type Put = (u: number, y: number, s: number, material: MaterialId, size?: number) => void;

export const putter =
	(blocks: Blocks, seed: number, top: number): Put =>
	(u, y, s, material, size = FINE) =>
		blocks.add(u, y, s, size, material, seed, (y - FLOOR) / Math.max(1, top - FLOOR));

/** The centre of row `r` of fine cubes from the floor up. */
export const rowY = (r: number) => FLOOR + (r + 0.5) * FINE;

/** Fill a box of cubes, every slot or (`hollow`) only its outside. */
export const box = (
	put: Put,
	[u0, u1]: [number, number],
	[y0, y1]: [number, number],
	[s0, s1]: [number, number],
	material: MaterialId,
	size = FINE,
	hollow = false
) => {
	const steps = (a: number, b: number) => {
		const out: number[] = [];
		const [lo, hi] = a < b ? [a, b] : [b, a];
		for (let v = lo + size / 2; v < hi + 1e-6; v += size) out.push(v);
		return out;
	};
	const us = steps(u0, u1);
	const ys = steps(y0, y1);
	const ss = steps(s0, s1);
	us.forEach((u, i) =>
		ys.forEach((y, j) =>
			ss.forEach((s, k) => {
				const edge =
					i === 0 ||
					i === us.length - 1 ||
					j === 0 ||
					j === ys.length - 1 ||
					k === 0 ||
					k === ss.length - 1;
				if (!hollow || edge) put(u, y, s, material, size);
			})
		)
	);
};
