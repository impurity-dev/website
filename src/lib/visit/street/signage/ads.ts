/**
 * The street's adverts that are not neon words: framed screens on the buildings, their pictures
 * always moving, some with someone on them talking; and tall holograms standing in the air by the
 * shopfronts and alley mouths. Once the horror starts every screen shows the same thing, flickering in unison. Pure.
 */
import type { Rgb } from '#lib/content/locations';
import type { Hologram } from '#lib/engine/effects/surface/hologram';
import { Screen, type ScreenState } from '#lib/engine/effects/surface/screen';
import { HologramSheet, at as placed } from '#lib/environment';
import { Material, type Blocks } from '#lib/engine/voxels/town';
import { aliveAt } from '#lib/visit/street/town/alive';
import { ALLEYS, DARK } from '#lib/visit/street/buildings/side-alleys';
import { box, FINE, FLOOR, HALF, putter, STREET_FRAME } from '#lib/visit/street/layout';

/**
 * A screen on a wall: where along the street and which side, how high its foot, its size, and
 * whether someone is on it talking.
 */
export type Billboard = {
    s: number;
    side: 1 | -1;
    y: number;
    long: number;
    high: number;
    talks: boolean;
};

const board = (s: number, side: 1 | -1, y: number, long = 6, high = 9): Billboard => ({
    s,
    side,
    y,
    long,
    high,
    talks: false
});
/** One with a presenter on it. */
const talking = (...at: Parameters<typeof board>): Billboard => ({ ...board(...at), talks: true });

export const BILLBOARDS: readonly Billboard[] = [
    board(9, -1, 24, 9, 12),
    talking(12, 1, 13.5, 7.5, 9),
    talking(40.5, -1, 13.5, 7.5, 9),
    board(44, 1, 13.5),
    board(56, -1, 30, 7.5, 12),
    talking(64.5, 1, 13.5, 9, 10.5),
    board(78, 1, 24, 12, 7.5),
    talking(84, -1, 13.5, 9, 9),
    board(96, -1, 13.5, 9, 10.5),
    board(110, 1, 21, 10.5, 7.5),
    board(122, -1, 27, 12, 15),
    talking(124.5, 1, 12, 7.5, 9),
    talking(139.5, 1, 18),
    board(150, -1, 18, 9, 6),
    talking(154.5, 1, 13.5, 10.5, 12),
    board(163.5, -1, 24, 7.5, 12),
    board(171, 1, 13.5, 12, 9),
    talking(177, -1, 12, 9, 10.5),
    board(190.5, -1, 21, 9, 13.5),
    talking(198, 1, 18, 7.5, 10.5),
    board(207, -1, 15, 10.5, 12),
    talking(216, 1, 13.5, 9, 9),
    board(228, -1, 27, 12, 9),
    board(238.5, 1, 21, 9, 12),
    talking(247.5, -1, 15, 10.5, 10.5),
    board(259.5, 1, 13.5, 12, 9),
    talking(268.5, -1, 13.5, 9, 12),
    board(280.5, 1, 24, 9, 7.5)
];

export const billboards = (blocks: Blocks) =>
    BILLBOARDS.forEach(({ s, side, y, long, high }, i) => {
        const put = putter(blocks, 0.03 + i * 0.071, FLOOR + y + high);
        const at = (d: number) => side * (HALF - d);
        const [y0, y1] = [FLOOR + y, FLOOR + y + high];
        // the picture a cube out from the wall, and a dark frame round it
        box(put, [at(FINE), at(FINE * 2)], [y0, y1], [s, s + long], Material.Billboard);
        for (const edge of [y0 - FINE, y1]) box(put, [at(0), at(FINE * 2)], [edge, edge + FINE], [s - FINE, s + long + FINE], Material.Trim);
        for (const end of [s - FINE, s + long]) box(put, [at(0), at(FINE * 2)], [y0, y1], [end, end + FINE], Material.Trim);
    });

const TINTS: readonly Rgb[] = [
    [1, 0.15, 0.65],
    [0.1, 0.85, 1],
    [1, 0.62, 0.08],
    [0.55, 0.25, 1],
    [0.15, 1, 0.55]
];

/** A hologram at `s` along the street and `u` across it, turned toward whoever comes up it. */
const standing = (s: number, u: number, y: number, wide: number, high: number, i: number): Hologram => {
    const { z, x } = STREET_FRAME;
    const lean = Math.sign(u) * 0.35;
    const sheet = new HologramSheet({ facing: [-z[0] + x[0] * lean, -z[2] + x[2] * lean], wide, high, tint: TINTS[i % TINTS.length] });
    sheet.place(placed(STREET_FRAME.at([u, FLOOR + y, s])));
    return sheet.hologram();
};

export const streetHolograms = (): Hologram[] => [
    standing(52, -(HALF - 3), 17, 4.5, 8, 0),
    standing(98, HALF - 3.5, 15, 5, 9, 1),
    standing(150, -(HALF - 4), 18, 6, 11, 3),
    standing(176, HALF - 4, 16, 5, 9, 2),
    standing(204, -(HALF - 5), 20, 6, 12, 4),
    // one over each alley's mouth, but the dark one
    ...ALLEYS.filter((a) => a !== DARK).map((a, i) => standing(a.s + a.wide / 2, a.side * (HALF - 1.5), a.high + 3.5, 3.5, 5, i + 2))
];

/**
 * How far a presenter's screen is angled off its wall, toward whoever comes up the street: flat
 * against it, it is hardly seen.
 */
const ANGLED = 0.75;

/** The screens over the billboards: where each is, out from its picture as far as its angle needs. */
export const streetScreens = (): Screen[] =>
    BILLBOARDS.map(({ s, side, y, long, high, talks }, i) => {
        const { x, z } = STREET_FRAME;
        const turn = talks ? ANGLED : 0;
        const [c, n] = [Math.cos(turn), Math.sin(turn)];
        const out = FINE * 2 + 0.2 + (long / 2) * n;
        return new Screen({
            at: STREET_FRAME.at([side * (HALF - out), FLOOR + y + high / 2, s + long / 2]),
            facing: [-side * x[0] * c - z[0] * n, -side * x[2] * c - z[2] * n],
            wide: long,
            high,
            shows: talks ? 'talker' : 'eye',
            seed: (0.07 + i * 0.317) % 1
        });
    });

/** How long they take to go wrong, all together. */
export const SCREENS_TURN = { over: 0.35 } as const;

const share = (v: number) => Math.min(1, Math.max(0, v));

/**
 * How screen `i` is: `watched`, how long since the street began to stare (not yet: undefined),
 * and `alive`, how long since the city woke. All go wrong in the same moment, and each goes red
 * as the waking reaches it. `still`: at once, for less motion.
 */
export const screenState = (i: number, on: number, watched: number | undefined, alive: number | undefined, still = false): ScreenState => {
    const { s } = BILLBOARDS[i];
    const look = watched === undefined ? 0 : still ? 1 : share(watched / SCREENS_TURN.over);
    const anger = alive === undefined ? 0 : still ? 1 : share(alive - aliveAt(s));
    return { on, look, anger };
};
