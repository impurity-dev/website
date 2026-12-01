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
export const TIMING = {
	out: 0.48,
	coverStart: 0.26,
	hold: 0.06,
	in: 0.62,
	reveal: 0.34
} as const;

/**
 * When the Watcher intercepts a jump, time slows between `from` and `until` (just short
 * of the voxel wall) and stays there until you answer.
 */
export const INTERCEPT = { from: 0.13, until: 0.24, crawl: 0.03, worldRate: 0.3 } as const;

/** The transition clock after `delta` seconds, held back while intercepted. */
export const advanceElapsed = (elapsed: number, delta: number, intercepted: boolean) => {
	if (!intercepted || elapsed >= INTERCEPT.until) {
		// already past the point of no return, or free to go
		return intercepted && elapsed < SWAP_AT ? Math.max(elapsed, INTERCEPT.until) : elapsed + delta;
	}
	if (elapsed < INTERCEPT.from) return Math.min(INTERCEPT.from, elapsed + delta);
	return Math.min(INTERCEPT.until, elapsed + delta * INTERCEPT.crawl);
};

export const BASE_FOV = 0.8;
export const WARP_FOV = 1.3;

export const SWAP_AT = TIMING.out;
export const IN_START = TIMING.out + TIMING.hold;
export const TRANSITION_DURATION = IN_START + TIMING.in;

export type TransitionPlan = {
	from: Pose;
	/** Where the lunge out is headed. */
	out: Pose;
	/** Where the camera bursts in from in the destination. */
	entry: Pose;
	/** Where the burst in comes to rest (the destination's rig at t = 0). */
	rest: Pose;
	color: Rgb;
};

export type TransitionFrame = {
	pose: Pose;
	fov: number;
	/** 0 = clear, 1 = screen fully covered by the voxel wall. */
	cover: number;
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
	const swapped = elapsed >= SWAP_AT;
	const done = elapsed >= TRANSITION_DURATION;

	let pose: Pose;
	let fov: number;
	if (!swapped) {
		const t = easeIn(clamp01(elapsed / TIMING.out));
		pose = lerpPose(plan.from, plan.out, t);
		fov = BASE_FOV + (WARP_FOV - BASE_FOV) * t;
	} else if (elapsed < IN_START) {
		pose = plan.entry;
		fov = WARP_FOV;
	} else {
		const t = easeOut(clamp01((elapsed - IN_START) / TIMING.in));
		pose = lerpPose(plan.entry, plan.rest, t);
		fov = WARP_FOV + (BASE_FOV - WARP_FOV) * t;
	}

	const cover = swapped
		? 1 - smoothstep(IN_START, IN_START + TIMING.reveal, elapsed)
		: smoothstep(TIMING.coverStart, TIMING.out, elapsed);

	return { pose, fov, cover, swapped, done };
};
