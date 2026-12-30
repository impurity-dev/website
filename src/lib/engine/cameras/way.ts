/**
 * A way walked on foot: places in order, joined by straight stretches on the ground. Where the
 * feet are is a distance along it; walking is that distance going toward a place's, never
 * faster than a walker goes. Pure.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';

export type WayProps<Id extends string> = {
    /** The places along it, in order. */
    ids: readonly Id[];
    /** Where the feet stand at each. */
    feet: Readonly<Record<Id, Vec3Tuple>>;
};

/** The way through `feet`, in the order of `ids`. */
export class Way<Id extends string> {
    readonly ids: readonly Id[];
    readonly feet: Readonly<Record<Id, Vec3Tuple>>;
    /** How far along it, end to end. */
    readonly length: number;
    private readonly marks = {} as Record<Id, number>;

    constructor(props: WayProps<Id>) {
        this.ids = props.ids;
        this.feet = props.feet;
        let along = 0;
        props.ids.forEach((id, i) => {
            if (i) {
                const [a, b] = [props.feet[props.ids[i - 1]], props.feet[id]];
                along += Math.hypot(b[0] - a[0], b[2] - a[2]);
            }
            this.marks[id] = along;
        });
        this.length = along;
    }

    /** How far along it a place is. */
    distanceTo = (id: Id) => this.marks[id];

    /** Where the feet are `s` along it, and which way it runs there (on the ground). */
    pointOn = (s: number): { at: Vec3Tuple; heading: [number, number] } => {
        const { ids, feet, marks } = this;
        const at = Math.max(0, Math.min(this.length, s));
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
        return { at: [...feet[ids[0]]] as Vec3Tuple, heading: [1, 0] };
    };
}

/** A walker on a way: how far along, and how far walked in all (for the steps). */
export type Walk = { s: number; walked: number };

/** A step of walking toward `goal` (a distance along), never faster than `pace`. */
export const walkToward = (walk: Walk, goal: number, dt: number, pace: number): Walk => {
    const left = goal - walk.s;
    const step = Math.sign(left) * Math.min(Math.abs(left), pace * dt);
    return { s: walk.s + step, walked: walk.walked + Math.abs(step) };
};
