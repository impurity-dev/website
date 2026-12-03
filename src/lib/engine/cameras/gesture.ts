/**
 * What the head does when something typed has no walk of its own: it leans in to take a thing,
 * sweeps to see what is here, ducks, or is jolted. With no body drawn, this is how a typed
 * action is seen to be done. Pure: a name and a time in, a movement of the head out.
 */
import type { Pose } from './director';
import { bearing, looking } from './head';
import type { Vec3Tuple } from '../shared/math';

export const GESTURES = ['take', 'sweep', 'work', 'solved', 'dodge', 'jolt', 'crouch'] as const;
export type GestureName = (typeof GESTURES)[number];

/** A movement of the head: turns in radians, steps as shares of the height of the eyes. */
export type Motion = { yaw: number; pitch: number; ahead: number; across: number; rise: number };

const STILL: Motion = { yaw: 0, pitch: 0, ahead: 0, across: 0, rise: 0 };

/** Seconds each lasts. A crouch is held until the feet set off or something else is done. */
export const LASTS: Record<GestureName, number> = {
	take: 1.4,
	sweep: 2,
	work: 0.7,
	solved: 1.8,
	dodge: 0.9,
	jolt: 0.8,
	crouch: Infinity
};
/** Seconds to get down into a crouch, and to get up out of it. */
const DOWN = 0.35;
/** What is left of a movement where less motion is asked for. */
export const REDUCED = 0.3;

/** Out and back, from 0 through 1 to 0. */
const bump = (u: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, u)));

/** The movement `t` seconds into a gesture. */
export const sample = (name: GestureName, t: number): Motion => {
	if (t < 0 || t >= LASTS[name]) return STILL;
	if (name === 'crouch') {
		const k = Math.min(1, t / DOWN);
		const down = k * k * (3 - 2 * k);
		return { ...STILL, rise: -0.42 * down, pitch: 0.05 * down };
	}
	const u = t / LASTS[name];
	const b = bump(u);
	switch (name) {
		// lean in and down to it, and back
		case 'take':
			return { ...STILL, ahead: 0.4 * b, rise: -0.2 * b, pitch: -0.3 * b };
		// one way, then the other, taking it all in
		case 'sweep':
			return { ...STILL, yaw: Math.sin(u * Math.PI * 2) * 0.5 * b, pitch: -0.05 * b };
		// bent to the machine for a moment
		case 'work':
			return { ...STILL, ahead: 0.09 * b, pitch: -0.11 * b };
		// the chin comes up as the way does
		case 'solved':
			return { ...STILL, rise: 0.1 * b, pitch: 0.2 * b };
		// down and to the side, out from under it
		case 'dodge':
			return { ...STILL, across: 0.45 * b, rise: -0.3 * b, yaw: -0.12 * b };
		// thrown back, shaken
		case 'jolt': {
			const fade = (1 - u) ** 2;
			return {
				...STILL,
				ahead: -0.3 * b,
				yaw: Math.sin(u * 30) * 0.07 * fade,
				pitch: Math.sin(u * 23) * 0.05 * fade
			};
		}
	}
};

/** A pose moved by a gesture, for eyes `height` above the ground. */
export const moved = (pose: Pose, motion: Motion, height: number): Pose => {
	const { yaw, pitch, reach } = bearing(pose);
	const [fx, fz] = [Math.cos(yaw), Math.sin(yaw)];
	const ahead = motion.ahead * height;
	const across = motion.across * height;
	const position: Vec3Tuple = [
		pose.position[0] + fx * ahead + fz * across,
		pose.position[1] + motion.rise * height,
		pose.position[2] + fz * ahead - fx * across
	];
	return looking(position, yaw + motion.yaw, pitch + motion.pitch, reach);
};

/** The gesture being made, if any. */
export class Gesturer {
	private current: { name: GestureName; time: number } | undefined;
	/** A crouch on its way back up: how long it has been rising. */
	private rising: number | undefined;

	get name() {
		return this.rising === undefined ? this.current?.name : undefined;
	}

	start = (name: GestureName) => {
		this.current = { name, time: 0 };
		this.rising = undefined;
	};

	/** The feet have set off: up out of a crouch. */
	release = () => {
		if (this.current?.name === 'crouch') this.rising ??= 0;
	};

	clear = () => {
		this.current = undefined;
		this.rising = undefined;
	};

	step = (dt: number, reduced = false): Motion => {
		if (!this.current) return STILL;
		this.current.time += dt;
		const { name, time } = this.current;
		let motion = sample(name, time);
		if (this.rising !== undefined) {
			this.rising += dt;
			const left = Math.max(0, 1 - this.rising / DOWN);
			motion = { ...motion, rise: motion.rise * left, pitch: motion.pitch * left };
			if (!left) this.clear();
		} else if (time >= LASTS[name]) this.clear();
		if (!reduced) return motion;
		return Object.fromEntries(
			Object.entries(motion).map(([key, value]) => [key, value * REDUCED])
		) as Motion;
	};
}
