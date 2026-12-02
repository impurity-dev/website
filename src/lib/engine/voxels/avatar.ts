/**
 * The visitor's figure, in the city's own cells: a hooded person five cells tall that walks, runs,
 * stands and breathes, and crouches on a ride. Pure: a pose in, cells out. The cells are not
 * snapped to the lattice, because the figure moves smoothly through it.
 */
import { CELL, Kind, type Cell } from './lattice';
import type { Vec3Tuple } from '../shared/math';

export type AvatarPose = {
	/** Feet. */
	at: Vec3Tuple;
	/** Radians; 0 faces +z. */
	heading: number;
	/** The walk cycle's phase, radians. */
	phase: number;
	/** 0 standing .. 1 running. */
	pace: number;
	/** Standing on a ride's disc. */
	riding?: boolean;
	/** Seconds, for the breath of one who is standing. */
	time?: number;
};

/** One block of the figure: where (in cells, x right, y up, z forward) and what it is. */
type Block = { x: number; y: number; z: number; kind: number };
const BODY = Kind.Avatar;
const VISOR = Kind.AvatarVisor;

const FIGURE: Block[] = [
	// boots and legs
	{ x: -0.55, y: 0.5, z: 0, kind: BODY },
	{ x: 0.55, y: 0.5, z: 0, kind: BODY },
	{ x: -0.55, y: 1.5, z: 0, kind: BODY },
	{ x: 0.55, y: 1.5, z: 0, kind: BODY },
	// a long coat
	{ x: -1, y: 2.5, z: 0, kind: BODY },
	{ x: 0, y: 2.5, z: 0, kind: BODY },
	{ x: 1, y: 2.5, z: 0, kind: BODY },
	{ x: -1, y: 3.5, z: 0, kind: BODY },
	{ x: 0, y: 3.5, z: 0, kind: BODY },
	{ x: 1, y: 3.5, z: 0, kind: BODY },
	// the hood and the lit visor in it
	{ x: 0, y: 4.5, z: 0, kind: BODY },
	{ x: 0, y: 4.5, z: 0.8, kind: VISOR }
];
/** The arms hang at the coat's sides and swing against the legs. */
const ARMS: Block[] = [
	{ x: -1.75, y: 3, z: 0, kind: BODY },
	{ x: 1.75, y: 3, z: 0, kind: BODY }
];

export const avatarCells = (pose: AvatarPose): Cell[] => {
	const { at, heading, phase, pace, riding = false, time = 0 } = pose;
	const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
	const swing = Math.sin(phase) * pace;
	const bob = riding
		? -0.35
		: Math.abs(Math.sin(phase)) * 0.12 * pace + Math.sin(time * 1.6) * 0.05 * (1 - pace);
	const out: Cell[] = [];
	const put = (b: Block, dz = 0, dy = 0) => {
		const [lx, ly, lz] = [b.x * CELL, (b.y + dy + bob) * CELL, (b.z + dz) * CELL];
		out.push({
			at: [at[0] + lx * cos + lz * sin, at[1] + ly, at[2] - lx * sin + lz * cos],
			along: (b.y + 0.5) / 5,
			seed: 0.5,
			kind: b.kind
		});
	};
	FIGURE.forEach((b) => {
		// the legs: one forward as the other goes back, lifted as they come through
		if (b.y < 2 && !riding) {
			const side = b.x < 0 ? 1 : -1;
			const forward = swing * 0.95 * side;
			put(b, forward, Math.max(0, Math.cos(phase) * side) * 0.28 * pace);
		} else put(b);
	});
	ARMS.forEach((b) => put(b, -swing * 0.8 * (b.x < 0 ? 1 : -1)));
	if (riding) {
		// the disc it stands on, carried with it
		for (let i = -1; i <= 1; i++)
			for (let j = -1; j <= 1; j++)
				out.push({
					at: [
						at[0] + (i * cos + j * sin) * CELL,
						at[1] - 0.9,
						at[2] + (-i * sin + j * cos) * CELL
					],
					along: 0.5,
					seed: 0.5,
					kind: Kind.Road
				});
	}
	return out;
};
