/**
 * A way walked on foot: places in order, joined by straight stretches on the ground. Where the
 * feet are is a distance along it; walking is that distance going toward a place's, never
 * faster than a walker goes. Pure.
 */
import type { Vec3Tuple } from '#lib/engine/shared/math';

export type Way<Id extends string> = {
    /** The places along it, in order. */
    ids: readonly Id[];
    /** Where the feet stand at each. */
    feet: Readonly<Record<Id, Vec3Tuple>>;
    /** How far along it, end to end. */
    length: number;
    /** How far along it a place is. */
    distanceTo: (id: Id) => number;
    /** Where the feet are `s` along it, and which way it runs there (on the ground). */
    pointOn: (s: number) => { at: Vec3Tuple; heading: [number, number] };
};

/** The way through `feet`, in the order of `ids`. */
export const wayThrough = <Id extends string>(ids: readonly Id[], feet: Readonly<Record<Id, Vec3Tuple>>): Way<Id> => {
    const marks = {} as Record<Id, number>;
    let along = 0;
    ids.forEach((id, i) => {
        if (i) {
            const [a, b] = [feet[ids[i - 1]], feet[id]];
            along += Math.hypot(b[0] - a[0], b[2] - a[2]);
        }
        marks[id] = along;
    });
    const length = along;
    const pointOn = (s: number) => {
        const at = Math.max(0, Math.min(length, s));
        for (let i = 1; i < ids.length; i++) {
            const [from, to] = [ids[i - 1], ids[i]];
            if (at > marks[to] && i < ids.length - 1) continue;
            const [a, b] = [feet[from], feet[to]];
            const stretch = marks[to] - marks[from];
            const t = stretch ? (at - marks[from]) / stretch : 0;
            const point: Vec3Tuple = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
            const heading: [number, number] = [(b[0] - a[0]) / (stretch || 1), (b[2] - a[2]) / (stretch || 1)];
            return { at: point, heading };
        }
        return { at: [...feet[ids[0]]] as Vec3Tuple, heading: [1, 0] as [number, number] };
    };
    return { ids, feet, length, distanceTo: (id) => marks[id], pointOn };
};

/** A walker on a way: how far along, and how far walked in all (for the steps). */
export type Walk = { s: number; walked: number };

/** A step of walking toward `goal` (a distance along), never faster than `pace`. */
export const walkToward = (walk: Walk, goal: number, dt: number, pace: number): Walk => {
    const left = goal - walk.s;
    const step = Math.sign(left) * Math.min(Math.abs(left), pace * dt);
    return { s: walk.s + step, walked: walk.walked + Math.abs(step) };
};
