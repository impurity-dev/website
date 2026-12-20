/**
 * Signal you can feel (owner, 2026-12-10): as it falls from `from` toward the floor the city
 * never takes it below (`floor`, as the story's scare), the edges of the view pulse red, harder
 * and faster. Pure.
 */
export const DANGER = {
    from: 85,
    floor: 40,
    /** How red the edge is just under `from`, and at the floor. */
    faint: 0.18,
    full: 0.8,
    /** Seconds a pulse takes, under `from` and at the floor (a heart speeding up). */
    slow: 1.2,
    fast: 0.5
} as const;

/** How far gone, 0 (at `from` or over) to 1 (at the floor). */
export const lostOf = (signal: number) => Math.max(0, Math.min(1, (DANGER.from - signal) / (DANGER.from - DANGER.floor)));

/** The red edge for `signal`: how strong (0: none) and how long a pulse is. */
export const dangerOf = (signal: number): { edge: number; beat: number } => {
    const lost = lostOf(signal);
    if (lost <= 0) return { edge: 0, beat: DANGER.slow };
    return {
        edge: DANGER.faint + (DANGER.full - DANGER.faint) * lost,
        beat: DANGER.slow + (DANGER.fast - DANGER.slow) * lost
    };
};
