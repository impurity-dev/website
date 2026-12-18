/**
 * The ground between two waypoints, as data: a way is a list of legs, each a line in 3D that is
 * walked on the ground, along a deck, or ridden. Where you are on a way is a distance along it.
 * Pure geometry: nothing here knows what walks it or what it is in.
 */
import type { Vec3Tuple } from '#lib/engine/shared/math';

export type LegKind = 'walk' | 'deck' | 'ride';
export type Leg = { kind: LegKind; points: Vec3Tuple[] };

/** How fast a walker goes, in units a second: on its feet, at a run, and carried. */
export type Speeds = { walk: number; run: number; ride: number };

const dist3 = (a: Vec3Tuple, b: Vec3Tuple) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lerp = (a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export const lengthOfLeg = (leg: Leg) => leg.points.slice(1).reduce((n, p, i) => n + dist3(p, leg.points[i]), 0);

/** The same legs walked the other way. */
export const turnedAbout = (legs: readonly Leg[]): Leg[] => [...legs].reverse().map((leg) => ({ kind: leg.kind, points: [...leg.points].reverse() }));

/** A walk on the ground through points: one leg. */
export const walkThrough = (points: readonly Vec3Tuple[], kind: LegKind = 'walk'): Leg => ({
    kind,
    points: points.map((p) => [...p] as Vec3Tuple)
});

/** How long a route takes, in seconds, at a pace. */
export const secondsFor = (legs: readonly Leg[], speeds: Speeds, running = false) =>
    legs.reduce((n, leg) => n + lengthOfLeg(leg) / (leg.kind === 'ride' ? speeds.ride : running ? speeds.run : speeds.walk), 0);

/** How far either side of a corner the heading is turned gradually, in units. */
export const BLEND = 1.4;

const headingOf = (a: Vec3Tuple, b: Vec3Tuple) => Math.atan2(b[0] - a[0], b[2] - a[2]);
const angleLerp = (a: number, b: number, t: number) => {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
};

/**
 * The way the walker faces `left` units into the segment ending at point `i`: the segment's own
 * heading, turned smoothly through a corner over `BLEND` either side of it, so a pivot is never a
 * jolt. The position is unchanged.
 */
const blendedHeading = (points: readonly Vec3Tuple[], i: number, left: number, len: number) => {
    const own = headingOf(points[i - 1], points[i]);
    if (i > 1 && left < BLEND) {
        const was = headingOf(points[i - 2], points[i - 1]);
        return angleLerp(was, own, 0.5 + (0.5 * left) / BLEND);
    }
    if (i < points.length - 1 && len - left < BLEND) {
        const next = headingOf(points[i], points[i + 1]);
        return angleLerp(own, next, 0.5 - (0.5 * (len - left)) / BLEND);
    }
    return own;
};

/** Where a point is along a way, `d` units from its start, and which way it faces there. */
export const pointAt = (legs: readonly Leg[], d: number): { at: Vec3Tuple; heading: number; kind: LegKind; leg: number; done: boolean } => {
    let left = Math.max(0, d);
    for (let l = 0; l < legs.length; l++) {
        const leg = legs[l];
        for (let i = 1; i < leg.points.length; i++) {
            const [a, b] = [leg.points[i - 1], leg.points[i]];
            const len = dist3(a, b);
            if (left <= len || (l === legs.length - 1 && i === leg.points.length - 1)) {
                const t = len ? Math.min(1, left / len) : 1;
                return {
                    at: lerp(a, b, t),
                    heading: blendedHeading(leg.points, i, left, len),
                    kind: leg.kind,
                    leg: l,
                    done: t >= 1 && l === legs.length - 1 && i === leg.points.length - 1
                };
            }
            left -= len;
        }
    }
    const last = legs.at(-1)?.points.at(-1) ?? [0, 0, 0];
    return {
        at: [...last],
        heading: 0,
        kind: 'walk',
        leg: Math.max(0, legs.length - 1),
        done: true
    };
};

/** The legs from `d` units along a way to its end. */
export const remaining = (legs: readonly Leg[], d: number): Leg[] => {
    let left = d;
    const out: Leg[] = [];
    for (const leg of legs) {
        const len = lengthOfLeg(leg);
        if (left >= len) {
            left -= len;
            continue;
        }
        if (left <= 0) out.push(leg);
        else {
            // cut this leg where `left` falls
            const points: Vec3Tuple[] = [];
            let at = left;
            for (let i = 1; i < leg.points.length; i++) {
                const [a, b] = [leg.points[i - 1], leg.points[i]];
                const seg = dist3(a, b);
                if (points.length) points.push(b);
                else if (at < seg) points.push(lerp(a, b, at / seg), b);
                else at -= seg;
            }
            out.push({ kind: leg.kind, points });
        }
        left = 0;
    }
    return out;
};

/** The legs from the start of a way to `d` units along it. */
export const upTo = (legs: readonly Leg[], d: number): Leg[] => {
    const total = legs.reduce((n, leg) => n + lengthOfLeg(leg), 0);
    return turnedAbout(remaining(turnedAbout(legs), total - d));
};
