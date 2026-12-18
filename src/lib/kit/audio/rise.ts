/**
 * Ground coming up out of the water, as cues (like `train.ts`): a low grind of stone, and a short
 * splash on top. Louder the nearer, panned toward where it is, silent when far. Pure.
 */
import type { Cue } from './warp';

/** Beyond this many units the ground rises unheard. */
export const RISE_RANGE = 60;
/** Seconds the whole of it lasts. */
export const RISE_SECONDS = 1.1;

/** How loud a rise is from `distance` units off, 0 to 1 (0 at or past the range). */
export const riseLoudness = (distance: number) => Math.max(0, 1 - distance / RISE_RANGE) ** 2;

/** Left (-1) to right (1) for a source at `to` seen from `from` looking round `yaw` (0 = +X). */
export const riseBearing = (from: [number, number], yaw: number, to: [number, number]) => {
    const rel = Math.atan2(to[1] - from[1], to[0] - from[0]) - yaw;
    return Math.max(-1, Math.min(1, -Math.sin(rel))) * 0.85;
};

export const riseCues = (distance: number, rise: number, pan: number): Cue[] => {
    const loud = riseLoudness(distance);
    if (loud <= 0) return [];
    const grind = 0.3 * loud;
    return [
        // stone dragged: filtered noise held low, 80 to 200 Hz, a little higher as it comes up
        {
            what: 'burst',
            at: 0,
            band: 'lowpass',
            from: 80 + 120 * rise,
            to: 80,
            q: 2,
            length: RISE_SECONDS,
            attack: 0.15,
            release: 0.5,
            level: grind,
            pan
        },
        {
            what: 'tone',
            at: 0,
            type: 'sine',
            from: 70,
            to: 48,
            length: RISE_SECONDS,
            attack: 0.1,
            level: grind * 0.6,
            pan
        },
        // the splash as it breaks the surface
        {
            what: 'burst',
            at: 0.05,
            band: 'bandpass',
            from: 1800,
            to: 700,
            q: 1.2,
            length: 0.35,
            attack: 0.02,
            level: 0.22 * loud,
            wet: 0.4,
            pan
        }
    ] as Cue[];
};
