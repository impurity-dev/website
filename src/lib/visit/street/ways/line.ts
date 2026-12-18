/**
 * The shape of the elevated line out past the tunnel: straight at the station, then one long
 * curve out and back, so the train leans into it on the way in and the city swings across the
 * windows. Things are laid on a straight line (`[u, y, s]`) and bent here. Pure, and mirrored by
 * the `rail` WGSL chunk, which bends the train as it runs (a test keeps the numbers equal).
 */
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { RAIL } from '#lib/visit/street/layout';

/**
 * Where the curve begins (`u`: nothing nearer the station bends), how long it is, and how far
 * out it swings, away from the city side. Out and back, so the first bend met, coming in, turns
 * toward the city.
 */
export const BEND = { from: 250, long: 1100, out: 100 } as const;

/** How far the line stands off its straight run at `u`, and which way it heads there (radians). */
export const bendAt = (u: number): { off: number; heading: number } => {
    const t = (u - BEND.from) / BEND.long;
    if (t <= 0 || t >= 1) return { off: 0, heading: 0 };
    const a = Math.PI * t;
    return {
        off: BEND.out * Math.sin(a) ** 2,
        heading: Math.atan(((BEND.out * Math.PI) / BEND.long) * Math.sin(2 * a))
    };
};

/** A step `[du, y, ds]` turned to run with the line where it heads `heading`. */
export const turnedBy = ([u, y, s]: Vec3Tuple, heading: number): Vec3Tuple => {
    const [c, n] = [Math.cos(heading), Math.sin(heading)];
    return [u * c - s * n, y, u * n + s * c];
};

/** A point laid beside a straight line, carried round the curve with it. */
export const onLine = ([u, y, s]: Vec3Tuple): Vec3Tuple => {
    const { off, heading } = bendAt(u);
    const [du, , ds] = turnedBy([0, 0, s - RAIL.s], heading);
    return [u + du, y, RAIL.s + off + ds];
};
