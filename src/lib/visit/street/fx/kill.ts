/**
 * Every kill is told the same way (owner, 2026-12-17): a windup (the deck arm snaps up and aims,
 * or the right hand draws back), a release (the beam leaves, or the fist lands), and an after:
 * the one hit digitises, its body going to coarse square cubes that drop out a few at a time.
 * The arms' own timing (`SHOT_AT` in `engine/viewmodel/acts.ts`, the strike's drive) is set to
 * `windup`, so the hit lands as the arm does. Pure.
 */

/** Seconds of each part of a kill. */
export const KILL = { windup: 0.3, release: 0.1, after: 0.8 } as const;

/** The whole of it: how long the one killed is still drawn. */
export const KILL_SECONDS = KILL.windup + KILL.release + KILL.after;

/** How far the one hit has digitised, `age` seconds after the kill was ordered (0 until it is hit, 1 once gone). */
export const digitalAt = (age: number): number =>
	Math.min(1, Math.max(0, (age - KILL.windup - KILL.release) / KILL.after));

/** Which part of a kill `age` seconds in is. */
export const killPhase = (age: number): 'windup' | 'release' | 'after' | 'done' =>
	age < KILL.windup
		? 'windup'
		: age < KILL.windup + KILL.release
			? 'release'
			: age < KILL_SECONDS
				? 'after'
				: 'done';
