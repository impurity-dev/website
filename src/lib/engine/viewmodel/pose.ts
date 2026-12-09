/**
 * Where the arms are, in the view's own space (`x` right, `y` up, `z` ahead of the eyes): at rest
 * low in the corners, swinging with the feet, breathing, trailing a turn of the head, and the left
 * one brought up to be read. Pure: what the body is doing in, two placements out.
 */
import type { Vec3Tuple } from '../shared/math';
import { SCREEN, type Side } from './model';

/** The side of an arm's voxel, in the view's units. */
export const ARM_VOXEL = 0.0095;

/** An arm's placement: where its wrist is, and its own axes (each a unit vector). */
export type ArmPose = { origin: Vec3Tuple; x: Vec3Tuple; y: Vec3Tuple; z: Vec3Tuple };

export type Body = {
	/** The lens, up and down in radians, and the view's width over its height. */
	fov: number;
	aspect: number;
	/** Where in a stride the feet are: a step is π. */
	phase: number;
	/** 0 standing, 1 a walk, up to `RUNNING`. */
	pace: number;
	/** Seconds, for the breath. */
	time: number;
	/** How far the arms still trail a turn of the head: across and up, radians. */
	sway: readonly [number, number];
	/** 0 at rest .. 1 the deck held up to be read. */
	raised: number;
};

export const RUNNING = 1.6;

const add = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (v: Vec3Tuple, f: number): Vec3Tuple => [v[0] * f, v[1] * f, v[2] * f];
const unit = (v: Vec3Tuple) => scale(v, 1 / (Math.hypot(...v) || 1));
const cross = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0]
];
const mix = (a: Vec3Tuple, b: Vec3Tuple, t: number) => add(scale(a, 1 - t), scale(b, t));

/** Square axes from which way the fingers point and which way the back of the hand faces. */
const aimed = (origin: Vec3Tuple, ahead: Vec3Tuple, back: Vec3Tuple): ArmPose => {
	const z = unit(ahead);
	const along = back[0] * z[0] + back[1] * z[1] + back[2] * z[2];
	const y = unit(add(back, scale(z, -along)));
	return { origin, x: cross(y, z), y, z };
};

/** Where a point of an arm (in its voxels) is in the view. */
export const onArm = ({ origin, x, y, z }: ArmPose, p: Vec3Tuple): Vec3Tuple =>
	add(
		origin,
		add(scale(x, p[0] * ARM_VOXEL), add(scale(y, p[1] * ARM_VOXEL), scale(z, p[2] * ARM_VOXEL)))
	);

/** The deck held up: how much of the view its screen may fill, and where its middle sits. */
export const HELD = { high: 0.44, wide: 0.84, y: 0.14 } as const;

const resting = (side: Side, body: Body): ArmPose => {
	const way = side === 'left' ? -1 : 1;
	const tall = body.aspect < 1;
	const deep = tall ? 1.35 : 1.22;
	const half = Math.tan(body.fov / 2) * deep;
	const wide = half * body.aspect;
	const swing = Math.sin(body.phase) * body.pace;
	// each step: the weight comes down and across, and the arms pump against each other
	const drop = Math.abs(Math.cos(body.phase)) * body.pace;
	const breath = Math.sin(body.time * 1.5) * 0.004;
	const [swayX, swayY] = body.sway;
	const origin: Vec3Tuple = [
		way * wide * (tall ? (side === 'left' ? 0.3 : 0.52) : 0.4) +
			Math.sin(body.phase) * 0.02 * body.pace -
			swayX * 0.12,
		-half * (side === 'left' ? 0.58 : 0.6) - drop * 0.028 + breath - swayY * 0.1,
		deep + way * swing * 0.055
	];
	return aimed(
		origin,
		[-way * 0.34 - swayX * 0.4, 0.24 + way * swing * 0.09 - swayY * 0.3, 1],
		// the left is rolled in a little, so the deck's screen is seen
		// the right one is rolled to show its knuckles and fingers
		side === 'left' ? [0.12, 1, -0.42] : [0.75, 1, -0.35]
	);
};

/** The left arm across the view, the screen square to the eyes; the right one out of the way. */
const reading = (side: Side, body: Body): ArmPose => {
	if (side === 'right') {
		const rest = resting(side, { ...body, pace: body.pace * 0.4 });
		return { ...rest, origin: add(rest.origin, [0.08, -0.14, 0]) };
	}
	const t = Math.tan(body.fov / 2);
	const long = (SCREEN.z[1] - SCREEN.z[0]) * ARM_VOXEL;
	const high = (SCREEN.x[1] - SCREEN.x[0]) * ARM_VOXEL;
	// far enough off for the screen to fit, whichever way the view is narrow
	const deep = Math.max(high / (2 * t * HELD.high), long / (2 * t * body.aspect * HELD.wide));
	const middle: Vec3Tuple = [
		Math.sin(body.phase) * 0.004 * body.pace,
		HELD.y * t * deep + Math.sin(body.time * 1.5) * 0.0006,
		deep
	];
	// fingers to the right, the back of the hand to the eyes
	const flat = aimed([0, 0, 0], [1, 0, 0], [0, 0, -1]);
	const centre = onArm(flat, [0, SCREEN.y, (SCREEN.z[0] + SCREEN.z[1]) / 2]);
	return { ...flat, origin: add(middle, scale(centre, -1)) };
};

export const armPose = (side: Side, body: Body): ArmPose => {
	const t = Math.max(0, Math.min(1, body.raised));
	const eased = t * t * (3 - 2 * t);
	if (eased === 0) return resting(side, body);
	const to = reading(side, body);
	if (eased === 1) return to;
	const from = resting(side, body);
	return aimed(
		mix(from.origin, to.origin, eased),
		mix(from.z, to.z, eased),
		mix(from.y, to.y, eased)
	);
};

/** Where the corners of the deck's screen are on the view, in pixels: top left, then clockwise. */
export const screenCorners = (
	left: ArmPose,
	{ fov, width, height }: { fov: number; width: number; height: number }
): [number, number][] => {
	const t = Math.tan(fov / 2);
	const [x0, x1] = SCREEN.x;
	const [z0, z1] = SCREEN.z;
	// held up, `-x` of the arm is the top of the screen and `z` runs to the right
	return (
		[
			[x0, z0],
			[x0, z1],
			[x1, z1],
			[x1, z0]
		] as const
	).map(([x, z]) => {
		const [px, py, pz] = onArm(left, [x, SCREEN.y + 0.2, z]);
		const deep = Math.max(pz, 1e-3);
		return [
			(0.5 + px / (2 * t * (width / height) * deep)) * width,
			(0.5 - py / (2 * t * deep)) * height
		];
	});
};

/**
 * The CSS `matrix3d` that lays a `wide` by `high` element onto the four corners given, top left
 * then clockwise (the element's `transform-origin` at `0 0`).
 */
export const ontoCorners = (
	corners: readonly (readonly [number, number])[],
	wide: number,
	high: number
) => {
	const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = corners;
	const [dx1, dx2, dx3] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3];
	const [dy1, dy2, dy3] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3];
	const det = dx1 * dy2 - dx2 * dy1;
	if (!det) return undefined;
	const g = (dx3 * dy2 - dx2 * dy3) / det;
	const h = (dx1 * dy3 - dx3 * dy1) / det;
	const values = [
		(x1 - x0 + g * x1) / wide,
		(y1 - y0 + g * y1) / wide,
		0,
		g / wide,
		(x3 - x0 + h * x3) / high,
		(y3 - y0 + h * y3) / high,
		0,
		h / high,
		0,
		0,
		1,
		0,
		x0,
		y0,
		0,
		1
	];
	return `matrix3d(${values.map((v) => +v.toFixed(8)).join(',')})`;
};
