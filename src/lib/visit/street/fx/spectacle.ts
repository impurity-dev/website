/**
 * Cinematic moments of the chase (owner, 2026-12-10: "things explode or change or zoom by us and
 * we look at it; not too much, sprinkled in"; owner 2026-12-17, fewer, and never over a fight): on its clock (the wall's: never
 * slowed with the world), each a flyer screaming past close or something bursting into cubes;
 * the head glances at it unless a move or a fight holds the eyes. Drafts for the owner. Pure: what
 * happens where and when, and the movers that show it.
 */
import { rng } from '#lib/core/data/rng';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Mover, Part } from '#lib/engine/voxels/figures/movers';
import { Material } from '#lib/engine/voxels/town';
import { SHUTTER } from '#lib/visit/street/town/alive';
import { FLOOR, GATE, RAIL, STANDS, streetPoint, WIDER } from '#lib/visit/street/layout';
import { CAR, DRONE } from '#lib/visit/street/town/sky';

/** A point on the street's grid: across, along, up (over the floor). */
type At = readonly [u: number, s: number, y: number];

export type Spectacle =
    /** Something flying past, from `from` to `to`. */
    | {
          kind: 'flyby';
          leg: string;
          at: number;
          seconds: number;
          what: string;
          from: At;
          to: At;
          car?: boolean;
      }
    /** Something bursting into cubes flung out and falling, at `where`. */
    | { kind: 'burst'; leg: string; at: number; seconds: number; what: string; where: At };

export const SPECTACLES: readonly Spectacle[] = [
    {
        kind: 'flyby',
        leg: 'chase1',
        at: 5.2,
        seconds: 1.2,
        what: 'a hover car, out of control, screaming low across the street just ahead',
        from: [-60, STANDS.out - 10, 11],
        to: [60, STANDS.out - 16, 8],
        car: true
    },
    {
        kind: 'flyby',
        leg: 'chase4',
        at: 4.6,
        seconds: 1.2,
        what: 'a drone screaming up the canyon past you',
        from: [-91 - WIDER, 22, 5],
        to: [-91 - WIDER, 76, 34]
    },
    {
        kind: 'burst',
        leg: 'chase6',
        at: 5,
        seconds: 1.4,
        what: 'the lamps along the arches blowing out as the train comes down',
        where: [-55 - WIDER, RAIL.s, RAIL.y + 5]
    },
    // the shutter is smashed (owner, 2026-12-17): something flies in low and goes through it, as
    // it holds (`SHUTTER.hold`), and the slats go in a burst
    {
        kind: 'flyby',
        leg: 'cliff',
        at: 0.2,
        seconds: SHUTTER.hold - 0.2,
        what: 'a hover car, out of control, coming in low and fast, straight at the shutter',
        from: [-55, GATE.s + 60, 32],
        to: [0, GATE.s + 0.5, 5],
        car: true
    },
    {
        kind: 'burst',
        leg: 'cliff',
        at: SHUTTER.hold,
        seconds: 1.4,
        what: 'the shutter bursting inward under it',
        where: [0, GATE.s, 5]
    }
];

/** The moment on in the leg named, `seconds` into it, and how far into it (seconds); if any. */
export const spectacleAt = (leg: string | undefined, seconds: number) => {
    const on = SPECTACLES.find((x) => x.leg === leg && seconds >= x.at && seconds < x.at + x.seconds);
    return on && { spectacle: on, t: seconds - on.at };
};

const place = ([u, s, y]: At): Vec3Tuple => streetPoint(s, u, FLOOR + y);

/** Where the eyes go for a moment `t` seconds in: what is flying, where it is now; the burst's heart. */
export const focusOf = (x: Spectacle, t: number): Vec3Tuple => {
    if (x.kind === 'burst') return place(x.where);
    const k = Math.max(0, Math.min(1, t / x.seconds));
    const [a, b] = [place(x.from), place(x.to)];
    return a.map((v, i) => v + (b[i] - v) * k) as Vec3Tuple;
};

/** How many cubes a burst flings, how far, how high, and how hard they fall. */
const BURST = { cubes: 30, far: 9, high: 6, g: 14 } as const;
const SHARD: readonly Part[] = [{ at: [0, 0, 0], size: [0.6, 0.6, 0.6], material: Material.Neon }];
const SPARK: readonly Part[] = [{ at: [0, 0, 0], size: [0.35, 0.35, 0.35], material: Material.Lantern }];

/** The movers of every moment, each with the index of its moment (seed `index`). */
export const spectacleMovers = (): { mover: Mover; index: number }[] =>
    SPECTACLES.flatMap((x, index) => {
        if (x.kind === 'flyby') {
            const way = [place(x.from), place(x.to)];
            const long = Math.hypot(way[1][0] - way[0][0], way[1][2] - way[0][2]);
            return [
                {
                    mover: {
                        way,
                        speed: long / x.seconds,
                        from: 0,
                        seed: 0.37,
                        parts: x.car ? CAR : DRONE
                    },
                    index
                }
            ];
        }
        const random = rng(9100 + index);
        const heart = place(x.where);
        return Array.from({ length: BURST.cubes }, () => {
            const turn = random() * Math.PI * 2;
            const far = BURST.far * (0.4 + random() * 0.6);
            const high = BURST.high * (0.3 + random());
            const [dx, dz] = [Math.cos(turn), Math.sin(turn)];
            // out and up, then falling: its arc in steps, so it moves along it at its own pace
            const way: Vec3Tuple[] = Array.from({ length: 9 }, (_, i) => {
                const q = i / 8;
                return [heart[0] + dx * far * q, heart[1] + high * q - BURST.g * q * q, heart[2] + dz * far * q];
            });
            return {
                mover: {
                    way,
                    speed: far / x.seconds,
                    from: 0,
                    seed: random(),
                    parts: random() < 0.4 ? SPARK : SHARD
                },
                index
            };
        });
    });
