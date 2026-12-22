/**
 * The room a walker needs: round every way walked in the street (down from the station, along
 * it to FOUR NINES, and every way of the chase), from just over the feet to over the eyes, nothing of
 * the city's dressing may be laid (an awning, a balcony, a wire, a tentacle). What stands on
 * the ground (a counter, a gate, a person) is kept off the ways by where the ways run instead;
 * `clearance.test.ts` walks every hop and finds nothing in the way. Pure.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { RUNS, type Mark } from '#lib/visit/street/ways/street-chase';
import { EYES, STAND_ASIDE, STANDS, STREET_FEET } from '#lib/visit/street/layout';
import { STATION_FEET } from '#lib/visit/street/rail/station';
import { CARRIAGE, DOORWAY } from '#lib/visit/street/ways/train';

/** How far from the line walked a cube's middle must be, and how far over the eyes and under the feet. */
const ROOM = { half: 1.4, over: 2, under: -0.1 } as const;

type Stretch = { a: Vec3Tuple; b: Vec3Tuple; box: [number, number, number, number] };

/** A point of a way as `[u, y, s]`, the feet's height over the street's floor. */
const feetOf = ([u, s, lift = 0]: Mark): Vec3Tuple => [u, STREET_FEET + lift, s];

/** The street's own walk, `[u, y, s]`: off the train, down from the station to FOUR NINES. */
const STREET_WALK: Vec3Tuple[] = [
    CARRIAGE,
    DOORWAY,
    STATION_FEET.platform,
    [STATION_FEET.gates[0], STATION_FEET.platform[1], STATION_FEET.platform[2]],
    STATION_FEET.gates,
    STATION_FEET.stairtop,
    STATION_FEET.stairfoot,
    ...(['mouth', 'stall', 'cafe', 'lane1', 'alley', 'backalley', 'lane2', 'out', 'door'] as const).map((stand): Vec3Tuple => [STAND_ASIDE[stand] ?? 0, STREET_FEET, STANDS[stand]])
];

const stretches = (): Stretch[] => {
    const lines = [STREET_WALK, ...Object.values(RUNS).map((marks) => marks.map(feetOf))];
    return lines.flatMap((points) =>
        points.slice(1).map((b, i) => {
            const a = points[i];
            return {
                a,
                b,
                box: [Math.min(a[0], b[0]) - ROOM.half, Math.max(a[0], b[0]) + ROOM.half, Math.min(a[2], b[2]) - ROOM.half, Math.max(a[2], b[2]) + ROOM.half]
            };
        })
    );
};

let made: Stretch[] | undefined;

/** Whether `[u, y, s]` on the street's grid is in the room a walker needs somewhere. */
export const inWay = (u: number, y: number, s: number): boolean => {
    made ??= stretches();
    for (const { a, b, box } of made) {
        if (u < box[0] || u > box[1] || s < box[2] || s > box[3]) continue;
        const [du, ds] = [b[0] - a[0], b[2] - a[2]];
        const long = du * du + ds * ds;
        const t = long ? Math.max(0, Math.min(1, ((u - a[0]) * du + (s - a[2]) * ds) / long)) : 0;
        if (Math.hypot(u - a[0] - du * t, s - a[2] - ds * t) > ROOM.half) continue;
        const feet = a[1] + (b[1] - a[1]) * t;
        if (y > feet + ROOM.under && y < feet + EYES + ROOM.over) return true;
    }
    return false;
};
