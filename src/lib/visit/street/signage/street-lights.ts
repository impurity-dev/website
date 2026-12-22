/**
 * The street's moving light: what spills from the café, the stall, FOUR NINES and the alleys' failing
 * lamps, the wash of the train's windows as it passes over, and whatever else is going by. Only
 * the nearest to the eyes are lit, as many as the shader takes. Pure.
 */
import { LAMP_COUNT } from '#lib/engine/effects/light/lamps';
import type { Spot } from '#lib/engine/effects/light/spotlights';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Rgb } from '#lib/content/locations';
import { ALLEYS, DARK, FIRST_LANE, lampOf, SECOND_LANE } from '#lib/visit/street/buildings/side-alleys';
import { LAMPS_BEFORE, type Lamps } from '#lib/visit/street/folk/walk';
import { ALLEY_LAMP } from '#lib/visit/street/buildings/chase-alley';
import { ARCADE, CAFE, FLOOR, HALF, RAIL, STALL, streetPoint, VENDING } from '#lib/visit/street/layout';
import { TRAIN, TRAIN_FLOOR, TRAIN_LENGTH } from '#lib/visit/street/ways/train';

/**
 * How much of the moon and the sky's light the street gives up, for its mood (the owner,
 * 2026-12-10: darker, the lights carrying more of it); less while it is only seen from the train.
 */
export const STREET_DIM = 0.8;
export const RIDE_DIM = 0.62;

/** How much brighter its lamps burn for the dark round them. */
const LAMP_GAIN = 1.35;

export type StreetLight = Spot & {
    /** A failing tube stutters; a sign breathes. None: steady. */
    moves?: 'stutter' | 'breathe';
    /** The first walk's alleys' lamps (0, 1): lit as the walk has them (`Walk.view`), never by the clock. */
    lane?: 0 | 1;
};

/** A light at `s` along the street, `u` across it and `y` up. */
const at = (s: number, u: number, y: number, radius: number, colour: Rgb, moves?: StreetLight['moves']): StreetLight => ({
    at: streetPoint(s, u, FLOOR + y),
    radius,
    colour,
    moves
});

const AMBER: Rgb = [0.95, 0.55, 0.2];
const CYAN: Rgb = [0.15, 0.7, 0.9];
const MAGENTA: Rgb = [0.9, 0.12, 0.6];
const SICKLY: Rgb = [0.4, 0.75, 0.5];

/** The lights that stand where they are. */
export const FIXED_LIGHTS: readonly StreetLight[] = [
    // the chase's alley: one tube, failing, sickly
    at(ALLEY_LAMP.s, ALLEY_LAMP.u, ALLEY_LAMP.y - FLOOR - 0.5, 14, SICKLY, 'stutter'),
    at(CAFE.s + CAFE.long / 2, CAFE.side * (HALF - 2), 7, 18, [0.55, 0.32, 0.12]),
    at(STALL.s + STALL.long / 2, STALL.side * (HALF - 7), 7, 18, [0.9, 0.42, 0.2]),
    at(ARCADE.s - 8, 0, 11, 44, CYAN, 'breathe'),
    ...VENDING.map((v) => at(v.s + 1, v.side * (HALF - 4), 4, 10, [0.55, 0.65, 0.8])),
    // (none in the dark one; the first walk's two are the walk's to light)
    ...ALLEYS.filter((a) => a !== DARK && a !== FIRST_LANE && a !== SECOND_LANE).map((a) => {
        const [u, y, s] = lampOf(a);
        return {
            at: streetPoint(s, u, y - 0.75),
            radius: 15,
            colour: SICKLY,
            moves: 'stutter' as const
        };
    }),
    // the first walk's: the one is dark and then stutters and settles low, the other is lit and then flashes
    ...[FIRST_LANE, SECOND_LANE].map((a, i) => {
        const [u, y, s] = lampOf(a);
        return { at: streetPoint(s, u, y - 0.75), radius: 9, colour: i ? AMBER : SICKLY, lane: i as 0 | 1 };
    }),
    // neon spilling onto the walls it hangs from, down both sides
    at(50, HALF - 3, 18, 22, CYAN, 'breathe'),
    at(62, -(HALF - 3), 20, 24, MAGENTA, 'breathe'),
    at(95, HALF - 3, 24, 24, [0.2, 0.35, 0.95], 'breathe'),
    at(136, -(HALF - 3), 16, 20, MAGENTA, 'breathe'),
    at(146, HALF - 3, 14, 22, AMBER, 'breathe'),
    at(172, -(HALF - 3), 18, 24, CYAN, 'breathe'),
    at(196, HALF - 3, 16, 22, MAGENTA, 'breathe')
];

const hash = (v: number) => {
    const h = Math.sin(v * 127.1) * 43758.5453;
    return h - Math.floor(h);
};

/** How bright a moving light is now: 0 to 1. */
export const strengthAt = (moves: StreetLight['moves'], seed: number, time: number) => {
    if (moves === 'stutter') {
        const beat = hash(Math.floor(time * 11) + seed * 31);
        return beat < 0.16 ? 0.08 : beat < 0.3 ? 0.55 : 1;
    }
    if (moves === 'breathe') return 0.82 + 0.18 * Math.sin(time * 1.3 + seed * 2.4);
    return 1;
};

/** The wash from the train's windows, a light under each car, while it is over or near the street. */
export const trainLights = (offset: number | undefined): Spot[] => {
    if (offset === undefined) return [];
    return Array.from({ length: TRAIN.cars }, (_, c) => {
        const u = offset - TRAIN_LENGTH / 2 + c * (TRAIN.car + TRAIN.gap) + TRAIN.car / 2;
        return { u, c };
    })
        .filter(({ u }) => Math.abs(u) < HALF + 40)
        .map(({ u }) => ({
            at: streetPoint(RAIL.s + TRAIN.half + 3, u, TRAIN_FLOOR - 1),
            radius: 48,
            colour: [1.1, 0.95, 0.72] as Rgb
        }));
};

const gap = (light: Spot, eye: Vec3Tuple) => Math.hypot(light.at[0] - eye[0], light.at[1] - eye[1], light.at[2] - eye[2]) - light.radius;

/**
 * The lights lit this frame: the train's and whatever else is passing first, then the standing
 * ones nearest `eye`. Under `steady` (less motion asked for) none stutters or breathes.
 */
export const lightsAt = ({
    time,
    eye,
    train,
    passing = [],
    steady = false,
    lanes = LAMPS_BEFORE
}: {
    time: number;
    eye: Vec3Tuple;
    train?: number;
    passing?: readonly Spot[];
    steady?: boolean;
    /** How lit the first walk's two lamps are (`Walk.view`). */
    lanes?: Lamps;
}): Spot[] => {
    const moving = [...trainLights(train), ...passing];
    const standing = FIXED_LIGHTS.map((light, i) => {
        const k = LAMP_GAIN * (light.lane !== undefined ? lanes[light.lane] : steady ? 1 : strengthAt(light.moves, i, time));
        const { at: where, radius, colour } = light;
        return { at: where, radius, colour: [colour[0] * k, colour[1] * k, colour[2] * k] as Rgb };
    }).sort((a, b) => gap(a, eye) - gap(b, eye));
    return [...moving, ...standing].slice(0, LAMP_COUNT);
};
