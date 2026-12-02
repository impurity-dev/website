/**
 * Where the camera wants to be to see the visitor in the city: behind and above while it goes,
 * higher and further back on a ride, and, while it waits at a landmark, to one side, looking
 * past it at what the place is for. Pure: where, and not how fast it gets there.
 */
import type { Pose } from '$lib/engine/cameras/director';
import type { Vec3Tuple } from '$lib/engine/shared/math';

export type Follow = {
	at: Vec3Tuple;
	heading: number;
	state: 'idle' | 'walking' | 'riding';
	/** What to look at while standing (a landmark's `look`), and where the camera stands to see it. */
	look?: Vec3Tuple;
	cam?: Vec3Tuple;
};

/** How far back and up the camera stands, on a wide screen and a narrow one. */
export const STAND = { wide: { back: 34, up: 13 }, narrow: { back: 46, up: 20 } } as const;

/**
 * The terminal covers the lower part of the screen, so what matters is seen in the upper part:
 * the camera aims lower than where it looks, which lifts the scene (and the visitor) into view.
 */
export const LIFT = { wide: 9, narrow: 7 } as const;

export const followGoal = (a: Follow, narrow = false, time = 0): Pose => {
	const { back, up } = narrow ? STAND.narrow : STAND.wide;
	const [fx, fz] = [Math.sin(a.heading), Math.cos(a.heading)];
	const ride = a.state === 'riding' ? 1.25 : 1;
	const lift = narrow ? LIFT.narrow : LIFT.wide;
	if (a.state !== 'idle' || !a.look) {
		return {
			position: [a.at[0] - fx * back * ride, a.at[1] + up * ride, a.at[2] - fz * back * ride],
			target: [a.at[0] + fx * 12, a.at[1] + 1 - lift, a.at[2] + fz * 12]
		};
	}
	// waiting at a landmark: the camera stands off to see the place with the visitor in it, and drifts
	const drift = Math.sin(time * 0.17) * 0.06;
	const [c, s] = [Math.cos(drift), Math.sin(drift)];
	const scale = narrow ? 1.35 : 1;
	const off = a.cam ?? [-fx * back * 0.9, up, -fz * back * 0.9];
	const [ox, oz] = [off[0] * scale, off[2] * scale];
	const look = a.look;
	return {
		position: [a.at[0] + ox * c - oz * s, a.at[1] + off[1] * scale, a.at[2] + ox * s + oz * c],
		target: [
			a.at[0] + (look[0] - a.at[0]) * 0.8,
			a.at[1] + (look[1] - a.at[1]) * 0.6 - lift,
			a.at[2] + (look[2] - a.at[2]) * 0.8
		]
	};
};

/**
 * The goal drawn in until nothing solid is in the camera's way: tried at full distance and then
 * nearer, so it never looks out from inside a wall of cells.
 */
export const clearOfCells = (
	goal: Pose,
	at: Vec3Tuple,
	blocked: (p: Vec3Tuple) => boolean
): Pose => {
	for (const k of [1, 0.75, 0.55, 0.4, 0.28]) {
		const position: Vec3Tuple = [
			at[0] + (goal.position[0] - at[0]) * k,
			at[1] + (goal.position[1] - at[1]) * k + (1 - k) * 4,
			at[2] + (goal.position[2] - at[2]) * k
		];
		if (!blocked(position)) return { position, target: goal.target };
	}
	return goal;
};
