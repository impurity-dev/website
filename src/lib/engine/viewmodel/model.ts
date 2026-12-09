/**
 * The visitor's arms as voxels: a coat sleeve, a fingerless glove and a bare finger's end on
 * each, and on the left forearm the wrist deck, its screen set in a bezel. Pure.
 *
 * An arm is in its own space, in voxels, from the wrist: `x` across (the right hand's thumb is on
 * `-x`), `y` out of the back of the hand, `z` toward the fingers. Same handedness as the view.
 */
import type { Vec3Tuple } from '../shared/math';

export type Side = 'left' | 'right';

/** Cubes to one unit of the shapes below. */
export const DETAIL = 1.7;

export type ArmVoxel = {
	at: Vec3Tuple;
	colour: Vec3Tuple;
	/** 0..1: how open to the light it is (1 nothing round it). */
	open: number;
	/** Lit from within. */
	glow: boolean;
};

type Paint = { colour: Vec3Tuple; glow?: boolean };
const paint = (r: number, g: number, b: number, glow = false): Paint => ({
	colour: [r, g, b],
	glow
});

const COAT = paint(0.075, 0.085, 0.12);
const SEAM = paint(0.035, 0.04, 0.06);
const STRAP = paint(0.16, 0.1, 0.06);
const BUCKLE = paint(0.55, 0.42, 0.2);
const GLOVE = paint(0.05, 0.05, 0.062);
const STITCH = paint(0.16, 0.17, 0.2);
const SKIN = paint(0.42, 0.24, 0.17);
const NAIL = paint(0.52, 0.34, 0.28);
const PLATE = paint(0.2, 0.22, 0.27);
const CASE = paint(0.075, 0.1, 0.095);
const CASE_DARK = paint(0.032, 0.042, 0.046);
const WORN = paint(0.2, 0.23, 0.21);
const BRASS = paint(0.5, 0.36, 0.14);
const CABLE = paint(0.45, 0.07, 0.1);
const GLASS = paint(0.006, 0.03, 0.022);
const GREEN = paint(0.15, 1.4, 0.7, true);
const AMBER = paint(1.5, 0.75, 0.1, true);
const CYAN = paint(0.12, 0.9, 1.4, true);
const RED = paint(1.4, 0.1, 0.15, true);

/** A solid: whether a voxel's middle is inside it, and what that voxel is. */
type Solid = {
	low: Vec3Tuple;
	high: Vec3Tuple;
	at: (p: Vec3Tuple) => Paint | undefined;
};

/** A box from `low` to `high`, its upright edges rounded by `round`. */
const box = (low: Vec3Tuple, high: Vec3Tuple, of: Paint, round = 0): Solid => ({
	low,
	high,
	at: ([x, y, z]) => {
		if (x < low[0] || x > high[0] || y < low[1] || y > high[1] || z < low[2] || z > high[2])
			return undefined;
		const dx = Math.max(low[0] + round - x, 0, x - (high[0] - round));
		const dz = Math.max(low[2] + round - z, 0, z - (high[2] - round));
		return Math.hypot(dx, dz) <= round + 1e-6 ? of : undefined;
	}
});

/**
 * A tapering round limb from `a` to `b`, `flat` times as high as it is wide. `of` says what it is
 * made of, by how far along it a voxel is (0..1) and which way round.
 */
const limb = (
	a: Vec3Tuple,
	b: Vec3Tuple,
	from: number,
	to: number,
	of: Paint | ((along: number, around: number) => Paint),
	flat = 1
): Solid => {
	const most = Math.max(from, to) + 1;
	const axis: Vec3Tuple = [b[0] - a[0], (b[1] - a[1]) / flat, b[2] - a[2]];
	const long = axis[0] ** 2 + axis[1] ** 2 + axis[2] ** 2 || 1;
	return {
		low: [0, 1, 2].map((i) => Math.min(a[i], b[i]) - most) as Vec3Tuple,
		high: [0, 1, 2].map((i) => Math.max(a[i], b[i]) + most) as Vec3Tuple,
		at: ([x, y, z]) => {
			const p: Vec3Tuple = [x - a[0], (y - a[1]) / flat, z - a[2]];
			const along = Math.max(
				0,
				Math.min(1, (p[0] * axis[0] + p[1] * axis[1] + p[2] * axis[2]) / long)
			);
			const off = [0, 1, 2].map((i) => p[i] - axis[i] * along);
			if (Math.hypot(...off) > from + (to - from) * along) return undefined;
			return typeof of === 'function' ? of(along, Math.atan2(off[1], off[0])) : of;
		}
	};
};

/** Each finger of a right hand, from the thumb's side: where it is across, and how long. */
const FINGERS = [
	{ x: -5.4, long: 1 },
	{ x: -1.8, long: 1.08 },
	{ x: 1.8, long: 1 },
	{ x: 5.4, long: 0.82 }
] as const;

/** The sleeve, the glove and the fingers of a right arm; later solids are laid over earlier. */
const hand = (): Solid[] => {
	const solids: Solid[] = [
		// the coat sleeve, creased as it comes down to the wrist
		limb([0, -1, -52], [0, 0, -9], 11.5, 8, (along, around) => {
			const crease = Math.sin(along * 38 + Math.sin(around * 2) * 1.6) > 0.86;
			return crease || Math.abs(around - 0.5) < 0.09 ? SEAM : COAT;
		}),
		// its turned-back cuff, a thread of light round it
		limb([0, 0, -12], [0, 0, -7], 8.8, 8.6, (along) =>
			along > 0.35 && along < 0.55 ? CYAN : along > 0.85 ? STITCH : SEAM
		),
		// the glove at the wrist, strapped
		limb([0, 0, -7], [0, 0, 2], 6.6, 6.8, GLOVE, 0.75),
		limb([0, 0, -4], [0, 0, -1], 7.2, 7.2, STRAP, 0.78),
		box([-2, 4, -4.5], [2, 6, -0.5], BUCKLE),
		// the palm, wider at the knuckles
		limb([-2.2, 0, 2], [-3.8, 0, 12], 5, 4.4, GLOVE, 0.7),
		limb([2.2, 0, 2], [3.8, 0, 12], 5, 4.2, GLOVE, 0.7),
		box([-6, -3, 1], [6, 2.6, 13], GLOVE, 2),
		// stitched seams over the back of it
		box([-3.6, 2, 2], [-3, 3.4, 11], STITCH),
		box([0, 2, 2], [0.6, 3.4, 11], STITCH),
		box([3.4, 2, 2], [4, 3.4, 11], STITCH)
	];
	for (const [i, { x, long }] of FINGERS.entries()) {
		const knuckle: Vec3Tuple = [x, 0.4, 13];
		const mid: Vec3Tuple = [x, -0.6, 13 + 6 * long];
		const last: Vec3Tuple = [x, -3.2, 13 + 9.4 * long];
		const tip: Vec3Tuple = [x, -6, 13 + 10.4 * long];
		solids.push(
			limb(knuckle, mid, 1.9, 1.75, (along) => (along > 0.82 ? STITCH : GLOVE)),
			limb(mid, last, 1.65, 1.5, SKIN),
			limb(last, tip, 1.5, 1.2, (along, around) => (along > 0.4 && around > 0.5 ? NAIL : SKIN)),
			// armour on the knuckle, and a light in the first one's
			box([x - 1.4, 2, 10.5], [x + 1.4, 4, 14], PLATE, 0.8)
		);
		if (i === 0) solids.push(box([x - 0.6, 4, 11.5], [x + 0.6, 4.6, 13], GREEN));
	}
	// the thumb, out to the side and in under
	solids.push(
		limb([-5, -1, 2], [-9.5, -2.2, 8.5], 3.2, 2.3, GLOVE),
		limb([-9.5, -2.2, 8.5], [-10.4, -3.6, 13], 2, 1.7, SKIN),
		limb([-10.4, -3.6, 13], [-10.2, -4.6, 16], 1.7, 1.3, (along, around) =>
			along > 0.3 && around > 0.4 ? NAIL : SKIN
		)
	);
	return solids;
};

/** The deck's screen on the left arm: its edges, and the height of its face. */
export const SCREEN = { x: [-10, 10], y: 14, z: [-41, -13] } as const;

/** The wrist deck, strapped on the back of the left forearm. */
const deck = (): Solid[] => {
	const [x0, x1] = SCREEN.x;
	const [z0, z1] = SCREEN.z;
	const top = SCREEN.y;
	const solids: Solid[] = [
		// the straps that hold it round the sleeve
		limb([0, -0.8, -42], [0, -0.7, -38], 11.9, 11.8, STRAP),
		limb([0, -0.3, -18], [0, -0.2, -14], 10.2, 10, STRAP),
		// its body, a darker foot under it
		box([x0 - 3, 6, z0 - 4], [x1 + 3, 9, z1 + 3], CASE_DARK, 3),
		box([x0 - 2.5, 9, z0 - 3], [x1 + 2.5, top - 1, z1 + 2.5], CASE, 3),
		// the screen, and the bezel standing round it
		box([x0, top - 1, z0], [x1, top, z1], GLASS),
		box([x0 - 2, top - 1, z0 - 2], [x0, top + 1, z1 + 2], CASE),
		box([x1, top - 1, z0 - 2], [x1 + 2, top + 1, z1 + 2], CASE),
		box([x0, top - 1, z0 - 2], [x1, top + 1, z0], CASE),
		box([x0, top - 1, z1], [x1, top + 1, z1 + 2], CASE),
		// a lit line inside the bottom edge
		box([x1, top + 1, z0 + 2], [x1 + 1, top + 2, z1 - 2], GREEN),
		// along the thumb's side of it: two knobs and a row of lamps
		limb([x1 + 3, 10.5, z0 + 5], [x1 + 4, 10.5, z0 + 5], 1.6, 1.4, BRASS),
		limb([x1 + 3, 10.5, z0 + 11], [x1 + 3.6, 10.5, z0 + 11], 1.1, 1, BRASS),
		// on the other side: a coil of red cable back to the elbow, and an aerial
		limb([x0 - 3.5, 8, z1], [x0 - 4.5, 10, z0 + 8], 1.2, 1.2, CABLE),
		limb([x0 - 4.5, 10, z0 + 8], [x0 - 2, 4, z0 - 9], 1.2, 1.2, CABLE),
		limb([x0 - 1, 11, z0 - 3], [x0 - 4, 21, z0 - 9], 0.8, 0.7, PLATE),
		box([x0 - 5, 21, z0 - 10], [x0 - 3, 23, z0 - 8], RED)
	];
	for (const [i, of] of [GREEN, AMBER, CYAN].entries())
		solids.push(box([x1 + 3, 10, z1 - 7 + i * 3], [x1 + 4, 12, z1 - 5.5 + i * 3], of));
	// grooves cut across the bezel's long edges, its worn lip, and vents in the elbow's end
	for (let z = z0 + 2; z < z1; z += 4)
		solids.push(box([x0 - 2, top + 0.5, z], [x0 - 0.5, top + 1.2, z + 1], CASE_DARK));
	solids.push(
		box([x0 - 0.6, top + 0.5, z0 - 0.6], [x0, top + 1.2, z1 + 0.6], WORN),
		box([x0 - 0.6, top + 0.5, z0 - 0.6], [x1, top + 1.2, z0], WORN),
		box([x0 - 0.6, top + 0.5, z1], [x1, top + 1.2, z1 + 0.6], WORN)
	);
	for (let x = x0 + 1; x < x1 - 1; x += 3)
		solids.push(box([x, top - 1, z0 - 3], [x + 1.4, top - 0.2, z0 - 2], GLASS));
	// screws at the corners
	for (const x of [x0 - 1.5, x1 + 0.5])
		for (const z of [z0 - 1.5, z1 + 0.5])
			solids.push(box([x, top + 1, z], [x + 1, top + 2, z + 1], BRASS));
	return solids;
};

const key = (x: number, y: number, z: number) => ((x + 256) * 512 + (y + 256)) * 512 + (z + 256);

/** The solids as the voxels that can be seen of them: those with a face open to the air. */
const voxels = (solids: readonly Solid[]): ArmVoxel[] => {
	const filled = new Map<number, { cell: Vec3Tuple; at: Vec3Tuple; of: Paint }>();
	for (const solid of solids) {
		const [x0, y0, z0] = solid.low.map((v) => Math.floor(v * DETAIL));
		const [x1, y1, z1] = solid.high.map((v) => Math.ceil(v * DETAIL));
		for (let x = x0; x <= x1; x++)
			for (let y = y0; y <= y1; y++)
				for (let z = z0; z <= z1; z++) {
					const at: Vec3Tuple = [(x - 0.5) / DETAIL, (y - 0.5) / DETAIL, (z - 0.5) / DETAIL];
					const of = solid.at(at);
					if (of) filled.set(key(x, y, z), { cell: [x, y, z], at, of });
				}
	}
	const out: ArmVoxel[] = [];
	for (const { cell, at, of } of filled.values()) {
		const [x, y, z] = cell;
		const has = (dx: number, dy: number, dz: number) => filled.has(key(x + dx, y + dy, z + dz));
		if (
			has(1, 0, 0) &&
			has(-1, 0, 0) &&
			has(0, 1, 0) &&
			has(0, -1, 0) &&
			has(0, 0, 1) &&
			has(0, 0, -1)
		)
			continue;
		let round = 0;
		for (let dx = -1; dx <= 1; dx++)
			for (let dy = -1; dy <= 1; dy++)
				for (let dz = -1; dz <= 1; dz++) if (has(dx, dy, dz)) round++;
		// a little grain, so no two faces of the same stuff are quite alike
		const grain =
			0.9 + 0.2 * (Math.abs(Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5) % 1);
		out.push({
			at,
			colour: of.glow ? of.colour : (of.colour.map((c) => c * grain) as Vec3Tuple),
			open: Math.max(0, Math.min(1, (26 - round) / 14)),
			glow: !!of.glow
		});
	}
	return out;
};

/** One arm's voxels. The left is the right mirrored, with the deck on it. */
export const armVoxels = (side: Side): ArmVoxel[] => {
	if (side === 'right') return voxels(hand());
	const mirrored = hand().map((solid): Solid => ({
		low: [-solid.high[0], solid.low[1], solid.low[2]],
		high: [-solid.low[0], solid.high[1], solid.high[2]],
		at: ([x, y, z]) => solid.at([-x, y, z])
	}));
	return voxels([...mirrored, ...deck()]);
};
