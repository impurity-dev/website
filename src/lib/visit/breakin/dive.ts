import { smoothstep as smooth } from '#lib/engine/shared/ease';
/**
 * The way through the screen: the monitor opens into a tunnel that eats the room; the tunnel
 * turns from falling text, to waves, to flat squares, and then thins away onto the voxel tunnel
 * of the world behind it (`WARP_IN`), out of whose light the world is built. Pure: a time in,
 * how much of each there is out.
 */

/** Seconds the dive takes, all of it, and with less motion asked for. */
export const DIVE = { total: 3.8, reduced: 0.9 } as const;
/** When the tunnel has eaten the whole screen. */
export const COVERED = 0.75;
/** When the squares give way: the world is let in, in its voxel tunnel, as this one thins. */
export const HANDOFF = 3.3;

export type DiveFrame = {
    /** How far the tunnel has opened: 0 the size of the screen it came from, 1 past the corners. */
    open: number;
    /** How much of the tunnel is falling text, waves and squares (they hand over to one another). */
    matrix: number;
    wave: number;
    squares: number;
    /** How fast the tunnel streams, in rings a second: faster as the end nears. */
    speed: number;
    /** How much of the tunnel is still there. */
    alpha: number;
    /** A white over everything: only where less motion is asked for. */
    white: number;
    done: boolean;
};

/** Up from `a` to `b`, held, and down from `c` to `d`. */
const band = (a: number, b: number, c: number, d: number, t: number) => smooth(a, b, t) * (1 - smooth(c, d, t));

export const diveAt = (t: number, reduced = false): DiveFrame => {
    if (reduced) {
        const white = 1 - smooth(DIVE.reduced * 0.4, DIVE.reduced, t);
        return {
            open: 1,
            matrix: 0,
            wave: 0,
            squares: 0,
            speed: 0,
            alpha: 0,
            white,
            done: t >= DIVE.reduced
        };
    }
    return {
        open: smooth(0, COVERED, t),
        matrix: 1 - smooth(1.1, 1.6, t),
        wave: band(1.1, 1.6, 2.2, 2.7, t),
        squares: smooth(2.2, 2.7, t),
        speed: 0.9 + 1.6 * smooth(0, 1, t) + 2.5 * smooth(2.7, HANDOFF, t),
        alpha: 1 - smooth(HANDOFF, DIVE.total, t),
        white: 0,
        done: t >= DIVE.total
    };
};
