import { CITADEL } from './citadel';
import type { Vec3Tuple } from '$lib/engine/shared/math';

/** A route traffic takes: a gentle arc from one structure to another. */
export type Link = {
	start: Vec3Tuple;
	/** The curve is pulled toward this point. */
	control: Vec3Tuple;
	end: Vec3Tuple;
	/** Destination indices at either end; the tower is not one. */
	ends: number[];
	kind: 'ring' | 'spoke' | 'bypass';
	/** For a bypass: the district whose failure it routes round. */
	around?: number;
};

/** Height at which cables leave the structures. */
const PORT = 12;

const between = (a: Vec3Tuple, b: Vec3Tuple, lift: number, bow = 0): Vec3Tuple => [
	(a[0] + b[0]) / 2 + bow,
	(a[1] + b[1]) / 2 + lift,
	(a[2] + b[2]) / 2
];

/**
 * The cluster's wiring: a ring joining neighbouring districts (closed behind the tower) and
 * a spoke from the tower to each of them, so no single cable matters. Round each district
 * runs a bypass, dark until that district goes down.
 */
export const clusterLinks = (): Link[] => {
	const ports = CITADEL.districts.map(({ x, z }): Vec3Tuple => [x + 1, PORT, z]);
	const count = ports.length;
	const ring = ports.map((start, i): Link => {
		const j = (i + 1) % count;
		const behind = j === 0;
		return {
			start,
			// the last one has to go round the back of the tower, not through it
			control: between(start, ports[j], behind ? 8 : 9, behind ? 92 : 0),
			end: ports[j],
			ends: [i, j],
			kind: 'ring'
		};
	});
	const spokes = ports.map((end, i): Link => {
		const reach = Math.hypot(end[0], end[2]);
		const start: Vec3Tuple = [(end[0] / reach) * 23, 44, (end[2] / reach) * 23];
		return { start, control: between(start, end, 6), end, ends: [i], kind: 'spoke' };
	});
	const bypasses = ports.map((port, i): Link => {
		const [a, b] = [(i + count - 1) % count, (i + 1) % count];
		// swung high and wide of the dead district, on its side of the tower
		const reach = Math.hypot(port[0], port[2]);
		const wide = 112;
		// the end districts' neighbours are on opposite sides: that way is round the back
		const behind = i === 0 || i === count - 1;
		return {
			start: ports[a],
			control: behind ? [150, 62, 0] : [(port[0] / reach) * wide, 62, (port[2] / reach) * wide],
			end: ports[b],
			ends: [a, b],
			kind: 'bypass',
			around: i
		};
	});
	return [...ring, ...spokes, ...bypasses];
};

/** The point `t` (0..1) along a link. Mirrors the `traffic` shader. */
export const along = ({ start, control, end }: Link, t: number): Vec3Tuple => {
	const u = 1 - t;
	return [0, 1, 2].map(
		(k) => u * u * start[k] + 2 * u * t * control[k] + t * t * end[k]
	) as Vec3Tuple;
};
