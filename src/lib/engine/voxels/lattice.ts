/**
 * The one voxel language: every structure is made of cells on the sea's lattice, all the same
 * size. A structure is a set of cells with a smooth `along` (0 at its root, 1 at its far end),
 * a `seed` shared by the whole structure and a `kind`. Nothing here is noisy: the look of
 * life comes from the skin's shader moving the cells as one smooth field.
 *
 * Pure: shapes in, cells out. `packCells` makes the thin-instance matrices.
 */
import type { Vec3Tuple } from '$lib/engine/shared/math';

/**
 * The side of every cell, and the spacing of the lattice: half the sea's 3, so the sea's
 * cells sit exactly on it and structures have the detail to curve.
 */
export const CELL = 1.5;
/** A cell is drawn a little smaller than its slot, so the lattice shows. */
export const CELL_FILL = 0.92;

export type Cell = {
	/** Centre of the cell, on the lattice. */
	at: Vec3Tuple;
	/** 0 at the root of its structure, 1 at the far end (a spire's lost top, a tendril's tip). */
	along: number;
	/** The same for every cell of one structure, so the whole of it moves as one. */
	seed: number;
	/** What the cell is, for the skin to treat differently (see `Kind`). */
	kind: number;
};

/**
 * `Portal` is the frame of a door; `Film` is the rippling sheet that fills its mouth. A `Pod`
 * is the shell of a machine and `PodCore` its lit heart: both read the machine's state.
 */
export const Kind = {
	Body: 0,
	Rib: 1,
	Tendril: 2,
	Float: 3,
	Portal: 4,
	Film: 5,
	Pod: 6,
	PodCore: 7,
	/** A way between wards: a road, a canal's pipe, a bridge's span. */
	Road: 8,
	Canal: 9,
	Span: 10,
	/** The crown of a machine that leads its group: drawn only while it does. */
	Crown: 11,
	/** A job being made on a machine: a ring round its pod, drawn only while it runs. */
	Module: 12,
	/** A slot of keys, coloured by the shard that holds it. */
	Slot: 13,
	/** The visitor: a hooded figure, and the lit visor in its hood. */
	Avatar: 14,
	AvatarVisor: 15
} as const;

/** The lattice slot nearest `v`. */
export const snap = (v: number) => Math.round(v / CELL) * CELL + 0;

const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

/** Collects cells, one to a lattice slot (the first to claim a slot keeps it). */
export class Cells {
	private readonly seen = new Set<string>();
	readonly out: Cell[] = [];
	add(x: number, y: number, z: number, along: number, seed: number, kind: number) {
		const [sx, sy, sz] = [snap(x), snap(y), snap(z)];
		const k = key(sx, sy, sz);
		if (this.seen.has(k)) return;
		this.seen.add(k);
		this.out.push({ at: [sx, sy, sz], along: Math.min(1, Math.max(0, along)), seed, kind });
	}
}

export type SpireShape = {
	/** Where its root is (the base is at `y0`). */
	x: number;
	z: number;
	y0?: number;
	height: number;
	/** Radius at the root, in world units. */
	radius: number;
	/** How far it leans over its height, in world units. */
	lean?: [number, number];
	/** How far its line wanders from the lean, in a slow S, in world units. */
	bend?: number;
	/** Swellings up its length: how many, and how much wider (0.3 = a third). */
	bulges?: { count: number; amount: number };
	/** The ribs that wind up it, and how fast. */
	ribs?: number;
	twist?: number;
	/** The thinnest it gets, in world units. */
	core?: number;
	seed: number;
};

/**
 * A woven spire: a hollow tower that narrows as it climbs but never closes, woven from ribs
 * that wind round it, swelling and wandering in a slow S. Taller than the camera can see.
 */
export const spire = (shape: SpireShape): Cell[] => {
	const { x, z, height, radius, seed } = shape;
	const y0 = shape.y0 ?? 0;
	const [leanX, leanZ] = shape.lean ?? [0, 0];
	const bend = shape.bend ?? 0;
	const bulges = shape.bulges ?? { count: 0, amount: 0 };
	const ribs = shape.ribs ?? 5;
	const twist = shape.twist ?? 0.045;
	const core = shape.core ?? CELL * 2.4;
	const cells = new Cells();
	const levels = Math.ceil(height / CELL);
	for (let level = 0; level <= levels; level++) {
		const along = level / levels;
		// narrows quickly at first, then holds a thin core: it never comes to a point
		const swell = 1 + bulges.amount * Math.sin(along * bulges.count * Math.PI * 2 + seed * 6);
		const r = Math.max(core, radius * (1 - 0.8 * Math.sqrt(along)) * swell);
		const cx = x + leanX * along * along + bend * Math.sin(along * Math.PI * 2 + seed * 9);
		const cz = z + leanZ * along * along + bend * Math.cos(along * Math.PI * 1.6 + seed * 5);
		const reach = Math.ceil(r / CELL) + 1;
		for (let i = -reach; i <= reach; i++) {
			for (let j = -reach; j <= reach; j++) {
				const d = Math.hypot(i, j) * CELL;
				if (d > r || d < r - CELL * 1.05) continue;
				// the weave: a rib is solid, between ribs the wall is open; the ribs braid
				const turn = Math.atan2(j, i) / (2 * Math.PI) + 0.5;
				const braid = 0.12 * Math.sin(level * 0.07 + seed * 9);
				const phase = (((turn * ribs + level * twist * ribs + braid + seed * 7) % 1) + 1) % 1;
				const solid = phase < 0.58;
				if (!solid && level % 12 !== 0) continue;
				cells.add(
					cx + i * CELL,
					y0 + level * CELL,
					cz + j * CELL,
					along,
					seed,
					solid ? Kind.Rib : Kind.Body
				);
			}
		}
	}
	return cells.out;
};

export type FloatShape = {
	x: number;
	y: number;
	z: number;
	radius: number;
	seed: number;
};

/**
 * A mass adrift above nothing: a flattened hollow shell that tapers to a drip below, with
 * a gap under it. Held up by nothing, as in a space that need not be real.
 */
export const floating = (shape: FloatShape): Cell[] => {
	const { x, y, z, radius, seed } = shape;
	const cells = new Cells();
	const reach = Math.ceil(radius / CELL) + 1;
	const depth = radius * 0.7;
	for (let i = -reach; i <= reach; i++)
		for (let j = -reach; j <= reach; j++)
			for (let k = -Math.ceil(depth / CELL) - 6; k <= Math.ceil((radius * 0.35) / CELL); k++) {
				const [px, py, pz] = [i * CELL, k * CELL, j * CELL];
				// wider above, drawn in to a point below
				const below = Math.max(0, -py) / depth;
				const flat = Math.hypot(px, pz) / (radius * (1 - below * 0.92));
				const dome = Math.abs(py) / (py >= 0 ? radius * 0.35 : depth);
				const d = Math.hypot(flat, dome * 0.8);
				if (d > 1 || d < 1 - 1.6 * (CELL / radius)) continue;
				cells.add(x + px, y + py, z + pz, 0.5 + py / (4 * radius), seed, Kind.Float);
			}
	return cells.out;
};

export type TendrilShape = {
	from: Vec3Tuple;
	to: Vec3Tuple;
	/** How far the middle hangs below the straight line. */
	sag?: number;
	/** Cells either side of the line: 0 is a single strand. */
	thickness?: number;
	seed: number;
};

/** A strand that leaves one structure and reaches for another, thinning to its tip. */
export const tendril = (shape: TendrilShape): Cell[] => {
	const { from, to, seed } = shape;
	const sag = shape.sag ?? 0;
	const cells = new Cells();
	const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
	const steps = Math.ceil(length / (CELL * 0.7));
	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const x = from[0] + (to[0] - from[0]) * t;
		const z = from[2] + (to[2] - from[2]) * t;
		// a slow sideways meander, so it reads as grown rather than drawn
		const meander = Math.sin(t * Math.PI * 3 + seed * 6.28) * CELL * 1.6 * Math.sin(t * Math.PI);
		const dx = to[2] - from[2];
		const dz = from[0] - to[0];
		const norm = Math.hypot(dx, dz) || 1;
		const y = from[1] + (to[1] - from[1]) * t - sag * Math.sin(t * Math.PI);
		const wide = Math.round((shape.thickness ?? 0) * (1 - t));
		for (let a = -wide; a <= wide; a++)
			for (let b = -wide; b <= wide; b++)
				cells.add(
					x + (dx / norm) * meander + a * CELL,
					y + b * CELL,
					z + (dz / norm) * meander,
					t,
					seed,
					Kind.Tendril
				);
	}
	return cells.out;
};

/**
 * Thin-instance matrices for cells: uniform scale and translation, with `along`, `seed` and
 * `kind` riding in the spare fourth row (indices 3, 7, 11), as the `lattice` shader reads.
 */
/** `size` is the side of a cell as drawn: the city's own unless something fine (hands) says so. */
export const packCells = (cells: readonly Cell[], size = CELL * CELL_FILL) => {
	const matrices = new Float32Array(cells.length * 16);
	cells.forEach((cell, i) => {
		const o = i * 16;
		matrices[o] = size;
		matrices[o + 3] = cell.along;
		matrices[o + 5] = size;
		matrices[o + 7] = cell.seed;
		matrices[o + 10] = size;
		matrices[o + 11] = cell.kind;
		matrices[o + 12] = cell.at[0];
		matrices[o + 13] = cell.at[1];
		matrices[o + 14] = cell.at[2];
		matrices[o + 15] = 1;
	});
	return { matrices, count: cells.length };
};
