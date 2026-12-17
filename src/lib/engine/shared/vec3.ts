import type { Vec3Tuple } from './math';

export const add3 = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [
	a[0] + b[0],
	a[1] + b[1],
	a[2] + b[2]
];
export const sub3 = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [
	a[0] - b[0],
	a[1] - b[1],
	a[2] - b[2]
];
export const scale3 = (a: Vec3Tuple, s: number): Vec3Tuple => [a[0] * s, a[1] * s, a[2] * s];
export const dot3 = (a: Vec3Tuple, b: Vec3Tuple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross3 = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0]
];
export const len3 = (a: Vec3Tuple) => Math.hypot(a[0], a[1], a[2]);
/** The distance between two points. */
export const dist3 = (a: Vec3Tuple, b: Vec3Tuple) =>
	Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** `a` scaled to length 1 (a zero vector stays zero). */
export const norm3 = (a: Vec3Tuple): Vec3Tuple => {
	const l = len3(a) || 1;
	return [a[0] / l, a[1] / l, a[2] / l];
};
/** `a` at `t` = 0, `b` at `t` = 1 (also used for colours). */
export const mix3 = (a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t
];
