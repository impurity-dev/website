import type { Vec3Tuple } from '#lib/engine/math/math';
import { bendAt, onLine, turnedBy } from '#lib/visit/street/ways/line';
import { TRAIN, TRAIN_LENGTH } from '#lib/visit/street/ways/train';
import { RAIL } from './layout';
import { aliveAt, CLIFF, collapses, slabOf, STRETCHES, streetLine } from '#lib/visit/street/town/alive';
import { HOLE_SHAPE, overHole } from '#lib/visit/street/plunge/holes';
import { LASH } from '#lib/visit/street/fx/lash';
import { attackAt, QUICK, type Outcome } from '#lib/visit/street/fx/fall';
import { AXIS, streetPoint, TRAIN_FLOOR } from './street';

/** What of the street's clocks says which stretches have fallen. */
export type Fallings = {
    line: ReturnType<typeof streetLine>;
    shutter: number | undefined;
    alive: number | undefined;
    falls: readonly (number | undefined)[];
};

/** The train's own roof, carried to `offset` along the line and turned with it. */
export const trainRoofAt = (offset: number) => {
    const [u, , s] = onLine([offset, 0, RAIL.s]);
    const [x, , z] = streetPoint(s, u, 0);
    const [du, , ds] = turnedBy([1, 0, 0], bendAt(offset).heading);
    const [ax, az] = AXIS;
    return {
        at: [x, z] as [number, number],
        axis: [-az * du + ax * ds, ax * du + az * ds] as [number, number],
        along: TRAIN_LENGTH / 2,
        across: TRAIN.half,
        // over the roof by a streak's length, so none pokes through it
        top: TRAIN_FLOOR + TRAIN.high + 2
    };
};

/** A thing in the train, `away` further out along the line than at the station, and round its bend. */
export const carriedAlong = (line: Fallings['line'], at: Vec3Tuple, away: number): Vec3Tuple => {
    const [x, z, ax, az] = line;
    const [dx, dz] = [at[0] - x, at[2] - z];
    const [u, y, s] = onLine([dz * ax - dx * az + away, at[1], dx * ax + dz * az]);
    return streetPoint(s, u, y);
};

/**
 * Whether `at` (in the world) was in a stretch of the street that has fallen (every sign hangs
 * inside its walls, on a bracket that falls with it), or past the shutter once it has gone.
 */
export const fallenAt = ({ line, shutter, alive, falls }: Fallings, at: Vec3Tuple) => {
    const [x, z, ax, az] = line;
    const s = (at[0] - x) * ax + (at[2] - z) * az;
    const u = (at[0] - x) * -az + (at[2] - z) * ax;
    // the shutter, its building and what hangs on its face go once it has given way
    if ((shutter ?? -1) > 0.5 && s < CLIFF.near + 1.5) return true;
    // over a hole that has opened in the road
    if (overHole(u, s) && (alive ?? -1) > aliveAt(s) + HOLE_SHAPE.after + 0.5) return true;
    return collapses(slabOf(u), slabOf(s)) && STRETCHES.some((stretch, i) => (falls[i] ?? -1) > 1 && s >= stretch.foot && s < stretch.top);
};

/**
 * What the city is doing to you now: in the fall, whichever attack is coming (the lash reaching for you, or the slab or
 * the block thrown), as `attackAt` has it.
 */
export const attacksAt = (falling: number | undefined, outcomes: readonly (Outcome | undefined)[]) => {
    let lash: { clock: number; by: number[] } | undefined;
    let hurl: { by: number[]; spin: number; size: number } | undefined;
    const t = falling;
    if (t === undefined) return { lash, hurl };
    QUICK.forEach((quick, i) => {
        const outcome = outcomes[i];
        const { at, spin, shown } = attackAt(i, t, outcome);
        if (!shown) return;
        if (quick.attack === 'lash') {
            // its tip comes at you; it uncoils slowly as it comes, then whips and goes back in
            const tip = streetPoint(LASH.to[2], LASH.to[0], LASH.to[1]);
            const end = outcome?.at;
            const clock = end === undefined ? (t - quick.at) * 0.3 : 1.2 + (t - end) * 2;
            lash = { clock, by: [at[0] - tip[0], at[1] - tip[1], at[2] - tip[2]] };
        } else hurl = { by: at, spin, size: quick.attack === 'block' ? 2.6 : 1 };
    });
    return { lash, hurl };
};

/** Whether any stretch of the street has begun to fall away behind you (`falls`: each stretch's clock, none before it goes). */
export const behindGone = (falls: readonly (number | undefined)[]) => falls.some((f) => f !== undefined && f > 0);
