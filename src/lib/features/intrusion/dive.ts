/**
 * The way through the screen: the monitor opens into a tunnel that eats the room, and the
 * tunnel turns from falling text, to waves, to voxels, before it thins away and the world it
 * has become is left. Pure: a time in, how much of each there is out.
 */

/** Seconds the dive takes, all of it, and with less motion asked for. */
export const DIVE = { total: 4.4, reduced: 0.9 } as const;
/** When the tunnel has eaten the whole screen: from here the world may be got ready behind it. */
export const COVERED = 0.75;

export type DiveFrame = {
	/** How far the tunnel has opened: 0 the size of the screen it came from, 1 past the corners. */
	open: number;
	/** How much of the tunnel is falling text, waves and voxels (they hand over to one another). */
	matrix: number;
	wave: number;
	voxel: number;
	/** How fast the tunnel streams, in rings a second. */
	speed: number;
	/** How much of the tunnel is still there: it thins away at the end. */
	alpha: number;
	done: boolean;
};

const smooth = (a: number, b: number, t: number) => {
	const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
	return x * x * (3 - 2 * x);
};
/** Up from `a` to `b`, held, and down from `c` to `d`. */
const band = (a: number, b: number, c: number, d: number, t: number) =>
	smooth(a, b, t) * (1 - smooth(c, d, t));

export const diveAt = (t: number, reduced = false): DiveFrame => {
	if (reduced) {
		const alpha = 1 - smooth(DIVE.reduced * 0.4, DIVE.reduced, t);
		return { open: 1, matrix: 0, wave: 0, voxel: 1, speed: 0, alpha, done: t >= DIVE.reduced };
	}
	return {
		open: smooth(0, COVERED, t),
		matrix: 1 - smooth(1.2, 1.8, t),
		wave: band(1.2, 1.8, 2.4, 3, t),
		voxel: smooth(2.4, 3, t),
		speed: 0.9 + 1.6 * smooth(0, 1, t) - 1.1 * smooth(2.8, DIVE.total, t),
		alpha: 1 - smooth(3.4, DIVE.total, t),
		done: t >= DIVE.total
	};
};
