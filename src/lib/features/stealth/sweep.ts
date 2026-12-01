/**
 * Moving unseen: the eye turns on a fixed round, and you go while it looks away. The
 * opening and the district search both play by this.
 */
import type { ScriptedPhase } from '$lib/features/watcher';

/** What the eye is doing as you try to move. */
export type Sight = 'clear' | 'turning' | 'sweeping';

/** Seconds of each part of the eye's sweep on the approach. */
export const SWEEP = { clear: 4.5, turning: 1.4, sweeping: 2.8 } as const;
export const SWEEP_PERIOD = SWEEP.clear + SWEEP.turning + SWEEP.sweeping;

export const sightAt = (clock: number): Sight => {
	const at = clock % SWEEP_PERIOD;
	if (at < SWEEP.clear) return 'clear';
	return at < SWEEP.clear + SWEEP.turning ? 'turning' : 'sweeping';
};

/** Seconds into the turn that a move still counts as made while it was looking away. */
export const REACTION_GRACE = 0.6;

/** After this many catches the crew covers for you: nobody gets stuck. */
export const MERCY = 3;

/** What the eye is seen doing in the world, for each part of its round. */
export const EYE_ACTS: Record<Sight, ScriptedPhase> = {
	clear: 'dormant',
	turning: 'searching',
	sweeping: 'locked'
};
