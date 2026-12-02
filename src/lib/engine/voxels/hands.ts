/**
 * The visitor's hands and forearms, seen in first person: voxels drawn in the camera's own
 * frame, so they ride the view wherever it turns. They are built of cells about a twelfth of the
 * city's, the one place that breaks the single cell size: a full cell at arm's length would be as
 * big as the screen. Pure: a pose in, cells out; the city drops them into the world each frame.
 */
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { Kind, type Cell } from './lattice';

/** The side of a hand's cell, and so of everything they are built from. */
export const HAND_CELL = 0.05;

export type HandsPose = {
	/** Where the eye is, and the camera's frame (each a unit vector). */
	eye: Vec3Tuple;
	forward: Vec3Tuple;
	right: Vec3Tuple;
	up: Vec3Tuple;
	/** Seconds, for the breath. */
	time: number;
	/** Phase of the stride, in radians, and how fast (0 standing .. 1 running). */
	phase: number;
	pace: number;
	/** 0..1: how hard the fingers are tapping (keys being pressed). */
	typing: number;
	/** Seconds, for the fingers' tapping. */
	tapTime: number;
	/** 0..1: how far an arm is reached out ahead (a puzzle solved). */
	reach: number;
	/** How far below the middle of the view the hands rest, as a share of their distance ahead. */
	lower?: number;
};

type Box = { x: number; y: number; z: number; w: number; h: number; d: number; kind: number };

/** The boxes of one hand, in its own space: x across (outward +), y up, z forward; in cells. */
const hand = (finger: (i: number) => number, curl: number): Box[] => {
	const boxes: Box[] = [
		// the sleeve: a coat sleeve running back off the bottom of the view
		{ x: 0, y: 0, z: -9, w: 5, h: 4, d: 7, kind: Kind.Avatar },
		// the cuff, lit at its edge
		{ x: 0, y: 0, z: -3, w: 5, h: 4, d: 2, kind: Kind.Avatar },
		// the palm
		{ x: 0, y: 0, z: 0, w: 4, h: 2, d: 4, kind: Kind.Avatar },
		// the thumb
		{ x: -3, y: 0, z: 1, w: 1, h: 1, d: 3, kind: Kind.Avatar }
	];
	for (let i = 0; i < 4; i++) {
		const lift = finger(i);
		// each finger is two joints, curled by `curl` and lifted by the tap
		boxes.push({ x: -1.5 + i, y: lift, z: 4, w: 1, h: 1, d: 2, kind: Kind.Avatar });
		boxes.push({
			x: -1.5 + i,
			y: lift - curl,
			z: 6,
			w: 1,
			h: 1,
			d: 2,
			kind: Kind.AvatarVisor
		});
	}
	return boxes;
};

const sub = (v: Vec3Tuple, f: number): Vec3Tuple => [v[0] * f, v[1] * f, v[2] * f];
const add = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** All the hands' cells, in the world, for this frame. */
export const handCells = (pose: HandsPose): Cell[] => {
	const out: Cell[] = [];
	const s = HAND_CELL;
	const breath = Math.sin(pose.time * 1.6) * 0.012;
	for (const side of [-1, 1]) {
		// running: the arms pump against each other, forward and back, and rise on the strike
		const stride = Math.sin(pose.phase + (side > 0 ? 0 : Math.PI)) * pose.pace;
		const forwardOf = 2.1 + stride * 0.25 + pose.reach * (side > 0 ? 0.7 : 0);
		const rise = Math.abs(Math.cos(pose.phase + (side > 0 ? 0 : Math.PI))) * 0.12 * pose.pace;
		const base: Vec3Tuple = [
			side * 0.62 - side * pose.pace * 0.08,
			(pose.lower ?? -0.39) * forwardOf + breath + rise,
			forwardOf
		];
		// the fingers tap in turn while typing, and rest a little curled otherwise
		const tap = (i: number) =>
			Math.max(0, Math.sin(pose.tapTime * 16 + i * 1.7 + (side > 0 ? 1 : 0))) * pose.typing * 1.4;
		const curl = 0.6 + pose.pace * 0.8 + pose.typing * 0.2;
		for (const box of hand(tap, curl)) {
			for (let i = 0; i < box.w; i++)
				for (let j = 0; j < box.h; j++)
					for (let k = 0; k < box.d; k++) {
						const local: Vec3Tuple = [
							(box.x + i - (box.w - 1) / 2) * side * s,
							(box.y + j) * s,
							(box.z + k) * s
						];
						// the hand's own angle: tipped in a little toward the middle of the view
						const tilt = side * 0.3;
						const lx = local[0] * Math.cos(tilt) + local[2] * Math.sin(tilt);
						const lz = -local[0] * Math.sin(tilt) + local[2] * Math.cos(tilt);
						const at = add(
							pose.eye,
							add(
								sub(pose.right, base[0] + lx),
								add(sub(pose.up, base[1] + local[1]), sub(pose.forward, base[2] + lz))
							)
						);
						out.push({ at, along: 0.5, seed: 0.5, kind: box.kind });
					}
		}
	}
	return out;
};
