import type { Pose } from '$lib/engine/cameras/director';
import type { LookId, Spot } from './outside';
import { EYES, SHORE, shoreCells, type ShoreId } from './shore';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import type { Voxel } from '$lib/engine/voxels/block';
import { CELL, Cells, Kind, snap, type Cell } from '$lib/engine/voxels/lattice';
import { add3, Motion, norm3, scale3, sub3, type Random } from '$lib/engine/voxels/shapes';

/** Where the eyes are, standing at a place on the causeway. */
const eyesAt = (id: ShoreId): Vec3Tuple => {
	const [x, y, z] = SHORE[id];
	return [x, y + EYES, z];
};

/**
 * The way in to the city: where you stand on the water west of the harbour, nearest last. The
 * first is where you were caught in the open; the rest each have broken cover to hide behind.
 * Low down, looking in along the road the city is built on.
 */
export const STATIONS: readonly Pose[] = [
	{ position: eyesAt('landing'), target: [-640, 70, 10] },
	{ position: eyesAt('hull'), target: [-640, 64, 10] },
	{ position: eyesAt('pylon'), target: [-640, 60, 0] },
	{ position: eyesAt('wheel'), target: [-640, 56, 0] }
];

/** A point just ahead of station `i`, where its wreck stands. */
function ahead(i: number): Vec3Tuple {
	const { position, target } = STATIONS[i];
	const flat = norm3(sub3([target[0], position[1], target[2]], position));
	return add3(position, scale3(flat, 13));
}

/** Standing at a wreck's place on the causeway: the wreck close before you, the city beyond. */
const atWreck = (i: number): Pose => STATIONS[i];

/**
 * Where you stand at each place on the water outside: the landing furthest out, a buoy, and a
 * few paces back from each of the three wrecks.
 */
export const OUTSIDE: Record<Spot, Pose> = {
	landing: { position: eyesAt('landing'), target: [-640, 30, 10] },
	buoy: { position: eyesAt('buoy'), target: [-1018, 14, 175] },
	hull: atWreck(1),
	pylon: atWreck(2),
	wheel: atWreck(3)
};

/** What the head is turned to for each thing that can be looked at out there. */
export const LOOK_AT: Record<LookId, Vec3Tuple> = {
	landing: [-1085, 10, 320],
	buoy: [-1018, 14, 175],
	hull: ahead(1),
	pylon: ahead(2),
	wheel: ahead(3),
	gates: [-640, 40, 10],
	eye: [-200, 270, 176]
};

/** How far you duck, behind cover, while the eye is on you. */
export const DUCK = 1.3;
/** How far ahead of the camera the cover stands. */
const COVER_AHEAD = 13;

/** Half the camera's vertical field of view, radians. */
const HALF_VIEW = 0.4;

const WRECK: [number, number, number] = [0.028, 0.02, 0.026];
const RUST: [number, number, number] = [0.09, 0.032, 0.02];
const EMBER: [number, number, number] = [1, 0.2, 0.08];

/**
 * A point of a wreck: `u` across the view, `h` above the bottom of the frame, `d` nearer
 * or farther.
 */
type Put = (u: number, h: number, d?: number, extra?: Partial<Voxel>) => void;
type Wreck = (put: Put, side: number, random: Random) => void;

/** A boat rolled onto its back: planked hull, bare ribs where it is stove in, a snapped mast. */
const hull: Wreck = (put, side, random) => {
	for (let u = -11; u <= 11; u += 0.8) {
		const keel = 0.2 + 3 * Math.sqrt(Math.max(0, 1 - (u / 11.5) ** 2));
		const stove = u * side > 2 && u * side < 6;
		for (let h = -3; h <= keel; h += 0.8) {
			const rib = Math.round(u / 0.8) % 3 === 0;
			if (stove && !rib && h > -0.5) continue;
			put(u + side * 3, h, (h / 4) ** 2 - 1, {
				c: rib || h > keel - 0.9 ? RUST : WRECK,
				s: [0.8, 0.8, rib ? 1.5 : 1]
			});
		}
		if (random() < 0.1) put(u + side * 3, keel - 0.4, -1.8, { s: 0.35, c: EMBER, e: 0.8 });
	}
	for (let k = 0; k <= 22; k++)
		put(side * (-6 - k * 0.18), 0.5 + k * 0.17, 0.6, { s: 0.5, c: RUST });
};

/** A fallen pylon: two rails and their lattice, lying on the slant, a lamp still trying. */
const pylon: Wreck = (put, side) => {
	for (let k = 0; k <= 60; k++) {
		const u = side * (-13 + k * 0.43);
		const rise = -1.2 + (k / 60) * 4.2;
		put(u, rise, 0, { s: 0.75, c: RUST });
		put(u, rise - 2.6, 0.8, { s: 0.75, c: RUST });
		const t = (k % 8) / 8;
		put(u, rise - 2.6 * t, 0.8 * t, { s: 0.42, c: WRECK });
		if (k % 8 === 0)
			for (let b = 0; b < 2.6; b += 0.5) put(u, rise - b, b * 0.3, { s: 0.45, c: WRECK });
	}
	put(side * 13, 3.4, 0, { s: 0.8, c: EMBER, e: 1.6, m: Motion.Blink, p1: 0.7 });
};

/** A great wheel off some machine, standing half sunk. */
const wheel: Wreck = (put, side) => {
	const [cu, ch] = [side * 6, -3];
	for (let a = 0; a < Math.PI * 2; a += 0.09) {
		for (const r of [6.2, 5.4]) {
			put(cu + Math.cos(a) * r, ch + Math.sin(a) * r, 0, { s: 0.7, c: r > 6 ? RUST : WRECK });
		}
		// its teeth
		if (Math.round(a / 0.09) % 7 === 0) {
			put(cu + Math.cos(a) * 6.8, ch + Math.sin(a) * 6.8, 0, { s: 0.8, c: RUST });
		}
	}
	for (let spoke = 0; spoke < 6; spoke++) {
		const a = (spoke / 6) * Math.PI * 2 + 0.3;
		for (let r = 0.8; r < 5.4; r += 0.6) {
			put(cu + Math.cos(a) * r, ch + Math.sin(a) * r, 0.2, { s: 0.55, c: WRECK });
		}
	}
	put(cu, ch, -0.5, { s: 1.4, c: EMBER, e: 0.9, m: Motion.Pulse, p1: 0.2, p2: 0 });
};

export const WRECKS: readonly Wreck[] = [hull, pylon, wheel];

/** Something broken just ahead of station `i`, standing out of the sea, to get behind. */
export const coverVoxels = (i: number, random: Random): Voxel[] => {
	const { position, target } = STATIONS[i];
	const flat = sub3([target[0], position[1], target[2]], position);
	const ahead = norm3(flat);
	const right: Vec3Tuple = [ahead[2], 0, -ahead[0]];
	const base = add3(position, scale3(ahead, COVER_AHEAD));
	// measured up from the bottom edge of the view, so it always shows however you look
	const tilt = Math.atan2(target[1] - position[1], Math.hypot(flat[0], flat[2]));
	const edge = position[1] + COVER_AHEAD * Math.tan(tilt - HALF_VIEW);
	const voxels: Voxel[] = [];
	const put: Put = (u, h, d = 0, extra = {}) => {
		const p = add3(
			add3(base, scale3(ahead, d)),
			add3(scale3(right, u), [0, edge + h - base[1], 0])
		);
		voxels.push({ p, s: 0.85, c: WRECK, ...extra });
	};
	// it stands off to alternate sides, leaving the way you are looking open
	WRECKS[(i - 1) % WRECKS.length](put, i % 2 === 0 ? -1 : 1, random);
	// loose wreckage lying all along the waterline
	for (let k = 0; k < 150; k++) {
		const u = random() * 28 - 14;
		put(u, random() ** 2 * 1.3 - 1.4, random() * 3 - 1.5, {
			s: 0.4 + random() * 0.8,
			c: random() < 0.4 ? RUST : WRECK
		});
	}
	return voxels;
};

/** Every piece of cover (the first station is out in the open). */
export const allCover = (random: Random = Math.random): Voxel[] => [
	...STATIONS.flatMap((_, i) => (i === 0 ? [] : coverVoxels(i, random))),
	...buoyVoxels()
];

/** The relay buoy: a squat float, a mast, and a lamp that blinks to nobody. */
export const buoyVoxels = (): Voxel[] => {
	const [x, , z] = LOOK_AT.buoy;
	const voxels: Voxel[] = [];
	for (let dx = -3; dx <= 3; dx += 1.5)
		for (let dz = -3; dz <= 3; dz += 1.5)
			for (let y = 6; y <= 9; y += 1.5)
				if (Math.hypot(dx, dz) < 3.6) voxels.push({ p: [x + dx, y, z + dz], s: 1.4, c: RUST });
	for (let y = 10.5; y <= 18; y += 1.5) voxels.push({ p: [x, y, z], s: 0.9, c: WRECK });
	voxels.push({ p: [x, 19.5, z], s: 1.4, c: EMBER, e: 2, m: Motion.Blink, p1: 0.9 });
	return voxels;
};

/** The same wreckage as lattice: every piece snapped to the city's cells, so it is of the one world. */
export const coverCells = (i: number, random: Random = Math.random): Cell[] => {
	const cells = new Cells();
	const voxels = coverVoxels(i, random);
	const top = Math.max(...voxels.map((v) => v.p[1]));
	const bottom = Math.min(...voxels.map((v) => v.p[1]));
	for (const v of voxels)
		cells.add(
			v.p[0],
			v.p[1],
			v.p[2],
			(v.p[1] - bottom) / Math.max(1, top - bottom),
			i / 10,
			// the rust of the ribs and keel holds the shape; the loose pieces drift
			(v.s as number | undefined) !== undefined && (v.s as number) < 0.7 ? Kind.Float : Kind.Rib
		);
	return cells.out;
};

/** How wide the platform you arrive on is, and how high its top stands (under the feet). */
export const PLATFORM = { radius: 22, top: 4.5 } as const;

/**
 * Where you arrive: a round platform out on the open water, the sea all round it. A rim of lit
 * cells, and a ring set into its floor, mark it out.
 */
export const platformCells = (): Cell[] => {
	const cells = new Cells();
	// centred on a slot of the lattice, so that what is measured here is what is drawn
	const [x, z] = [snap(OUTSIDE.landing.position[0]), snap(OUTSIDE.landing.position[2])];
	const { radius, top } = PLATFORM;
	const reach = Math.ceil(radius / CELL);
	for (let i = -reach; i <= reach; i++)
		for (let j = -reach; j <= reach; j++) {
			const r = Math.hypot(i, j) * CELL;
			if (r > radius) continue;
			const rim = r > radius - CELL;
			const ring = Math.abs(r - radius * 0.45) < CELL * 0.5;
			cells.add(x + i * CELL, top, z + j * CELL, 0.4, 0.95, rim || ring ? Kind.Road : Kind.Rib);
			// it stands on a short stem of stone, sunk into the water
			if (r < radius * 0.35) cells.add(x + i * CELL, top - CELL, z + j * CELL, 0.2, 0.95, Kind.Rib);
		}
	return cells.out;
};

/** The buoy as cells of the same lattice. */
export const buoyCells = (): Cell[] => {
	const cells = new Cells();
	for (const v of buoyVoxels())
		cells.add(
			v.p[0],
			v.p[1],
			v.p[2],
			0.2,
			0.9, // the lamp burns amber, as the ways do
			(v.e ?? 0) > 1 ? Kind.Road : Kind.Rib
		);
	return cells.out;
};

/** All the cover, and the buoy, as cells (the first station is out in the open). */
export const allCoverCells = (random: Random = Math.random): Cell[] => [
	...wreckCells(random),
	...groundCells()
];

/** What was out on the water before us: the wrecks and the buoy. */
export const wreckCells = (random: Random = Math.random): Cell[] => [
	...STATIONS.flatMap((_, i) => (i === 0 ? [] : coverCells(i, random))),
	...buoyCells()
];

/** What we made to stand on: the platform we land on and the causeway. */
export const groundCells = (): Cell[] => [...platformCells(), ...shoreCells()];
