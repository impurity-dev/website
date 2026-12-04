/**
 * The way through the screen: the monitor opens into a tunnel that eats the room; the tunnel
 * turns from falling text, to waves, to voxels, and rushes on toward a light at its end that
 * grows until it is all there is. Out of that white the world resolves round you. Pure: a time
 * in, how much of each there is out.
 */

/** Seconds the dive takes, all of it, and with less motion asked for. */
export const DIVE = { total: 4.8, reduced: 0.9 } as const;
/** When the tunnel has eaten the whole screen: from here the world may be got ready behind it. */
export const COVERED = 0.75;
/** When the light at the end fills the view: the world starts to resolve behind the white. */
export const FLASH = 3.6;

export type DiveFrame = {
	/** How far the tunnel has opened: 0 the size of the screen it came from, 1 past the corners. */
	open: number;
	/** How much of the tunnel is falling text, waves and voxels (they hand over to one another). */
	matrix: number;
	wave: number;
	voxel: number;
	/** How fast the tunnel streams, in rings a second: faster as the light nears. */
	speed: number;
	/** How much of the tunnel is still there. */
	alpha: number;
	/** How far the light at the end has grown (0 a glow, 1 the whole view). */
	light: number;
	/** The white the light becomes, over everything, and then lets go of. */
	white: number;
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
		const white = 1 - smooth(DIVE.reduced * 0.4, DIVE.reduced, t);
		return {
			open: 1,
			matrix: 0,
			wave: 0,
			voxel: 0,
			speed: 0,
			alpha: 0,
			light: 1,
			white,
			done: t >= DIVE.reduced
		};
	}
	return {
		open: smooth(0, COVERED, t),
		matrix: 1 - smooth(1.1, 1.6, t),
		wave: band(1.1, 1.6, 2.2, 2.7, t),
		voxel: smooth(2.2, 2.7, t),
		speed: 0.9 + 1.6 * smooth(0, 1, t) + 2.5 * smooth(2.7, FLASH, t),
		alpha: 1 - smooth(FLASH - 0.05, FLASH + 0.05, t),
		light: smooth(2.7, FLASH, t),
		white: smooth(3.15, FLASH, t) * (1 - smooth(FLASH + 0.15, DIVE.total, t)),
		done: t >= DIVE.total
	};
};
