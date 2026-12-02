import type { Rgb } from '$lib/content/locations';
import type { Pose } from '../cameras/director';
import { clamp01 } from '../cameras/director';
import { lerp3 } from '../voxels/shapes';

/**
 * A realm-to-realm jump, fast and violent:
 *   out   — the camera lunges toward the exit while the lens widens (speed warp)
 *   cover — a wall of voxels in the destination's colour floods the screen
 *   swap  — behind the wall, the old realm vanishes and the new one appears
 *   in    — the camera bursts out of the entry point and brakes into the view
 */
export type Timing = {
	out: number;
	coverStart: number;
	hold: number;
	in: number;
	reveal: number;
};

export const TIMING: Timing = {
	out: 0.48,
	coverStart: 0.26,
	hold: 0.06,
	in: 0.62,
	reveal: 0.34
};

/**
 * Through a door, between the city and a place: the camera is carried through the mouth while
 * the world comes undone round it (swirled into the door and given out to nothing), then,
 * in the new place, is made again from the same chaos. The wall only flashes, to hide the swap.
 */
export const PORTAL_TIMING: Timing = {
	out: 1.5,
	coverStart: 1.2,
	hold: 0.1,
	in: 1.3,
	reveal: 0.5
};

/**
 * When the Watcher intercepts a jump, time slows between `from` and `until` (just short
 * of the voxel wall) and stays there until you answer.
 */
export const INTERCEPT = { from: 0.13, until: 0.24, crawl: 0.03, worldRate: 0.3 } as const;

/** The transition clock after `delta` seconds, held back while intercepted. */
export const advanceElapsed = (
	elapsed: number,
	delta: number,
	intercepted: boolean,
	timing: Timing = TIMING
) => {
	// the same window, in the same proportion, however long the jump is
	const from = timing === TIMING ? INTERCEPT.from : timing.coverStart * 0.5;
	const until = timing === TIMING ? INTERCEPT.until : timing.coverStart * 0.92;
	if (!intercepted || elapsed >= until) {
		// already past the point of no return, or free to go
		return intercepted && elapsed < timing.out ? Math.max(elapsed, until) : elapsed + delta;
	}
	if (elapsed < from) return Math.min(from, elapsed + delta);
	return Math.min(until, elapsed + delta * INTERCEPT.crawl);
};

export const BASE_FOV = 0.8;
export const WARP_FOV = 1.3;

export const SWAP_AT = TIMING.out;
export const IN_START = TIMING.out + TIMING.hold;
export const TRANSITION_DURATION = IN_START + TIMING.in;

/** How long a jump with this timing lasts, and when it swaps. */
export const durationOf = (timing: Timing) => timing.out + timing.hold + timing.in;

export type TransitionPlan = {
	from: Pose;
	/** Where the lunge out is headed. */
	out: Pose;
	/** Where the camera bursts in from in the destination. */
	entry: Pose;
	/** Where the burst in comes to rest (the destination's rig at t = 0). */
	rest: Pose;
	color: Rgb;
	/** Through a door: the world comes undone round the camera (see `PORTAL_TIMING`). */
	portal?: boolean;
};

export type TransitionFrame = {
	pose: Pose;
	fov: number;
	/** 0 = clear, 1 = screen fully covered by the voxel wall. */
	cover: number;
	/** How far the world is undone (0 whole, 1 gone): the old realm's before the swap, the new one's after. */
	chaos: number;
	/** True once the destination should be the active realm. */
	swapped: boolean;
	done: boolean;
};

const easeIn = (t: number) => t * t * t;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const smoothstep = (a: number, b: number, x: number) => {
	const t = clamp01((x - a) / (b - a));
	return t * t * (3 - 2 * t);
};

const lerpPose = (a: Pose, b: Pose, t: number): Pose => ({
	position: lerp3(a.position, b.position, t),
	target: lerp3(a.target, b.target, t)
});

/** The camera and screen state `elapsed` seconds into a transition. */
export const sampleTransition = (plan: TransitionPlan, elapsed: number): TransitionFrame => {
	const timing = plan.portal ? PORTAL_TIMING : TIMING;
	const swapAt = timing.out;
	const inStart = timing.out + timing.hold;
	const swapped = elapsed >= swapAt;
	const done = elapsed >= inStart + timing.in;

	let pose: Pose;
	let fov: number;
	if (!swapped) {
		const t = easeIn(clamp01(elapsed / timing.out));
		pose = lerpPose(plan.from, plan.out, t);
		fov = BASE_FOV + (WARP_FOV - BASE_FOV) * t;
	} else if (elapsed < inStart) {
		pose = plan.entry;
		fov = WARP_FOV;
	} else {
		const t = easeOut(clamp01((elapsed - inStart) / timing.in));
		pose = lerpPose(plan.entry, plan.rest, t);
		fov = WARP_FOV + (BASE_FOV - WARP_FOV) * t;
	}

	// through a door the wall only flashes over the swap; otherwise it floods the screen
	const wall = plan.portal ? 0.4 : 1;
	const cover =
		wall *
		(swapped
			? 1 -
				smoothstep(
					plan.portal ? swapAt : inStart,
					inStart + timing.reveal * (plan.portal ? 0.6 : 1),
					elapsed
				)
			: smoothstep(timing.coverStart, timing.out, elapsed));

	// undone as the camera nears the door, whole again as it settles in the new place
	const chaos = plan.portal
		? swapped
			? 1 - smoothstep(swapAt + timing.hold * 0.5, inStart + timing.in * 0.9, elapsed)
			: smoothstep(0, timing.out * 0.95, elapsed)
		: 0;

	return { pose, fov, cover, chaos, swapped, done };
};
