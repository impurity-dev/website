/**
 * What the ride in sees across the water (owner, 2026-12-10: the distant city just a city): a
 * great suspension bridge from the town's shore to the city's, high enough for the ships that
 * pass under it, and a few towers on the far shore that stand well over the rest. Seen, never
 * walked.
 *
 * Laid on a grid beside the street's site: `u` along its way (under 0 toward the city), `s`
 * across it, the way the train comes from. Pure.
 */
import { Frontage } from '#lib/environment';
import type { BuildShape } from '#lib/engine/effects/build';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { rng } from '#lib/core/data/rng';
import { box, putter, styleOf, type Building, type Put } from '#lib/engine/voxels/facade';
import { Blocks, Material, packBlocks, type Block, type Frame } from '#lib/engine/voxels/town';
import { siteAxis, STREET_SITE } from '#lib/kit/atlas';
import { WATER } from '#lib/visit/city/metropolis/life/city-traffic';

const [AX, AZ] = siteAxis(STREET_SITE);
const [OX, , OZ] = STREET_SITE.origin;

export const WATERFRONT_FRAME: Frame = {
    at: ([u, y, s]) => [OX + AX * u - AZ * s, y, OZ + AZ * u + AX * s],
    x: [AX, 0, AZ],
    z: [-AZ, 0, AX]
};

/**
 * The bridge: its two ends along the way, where across it stands, its deck's top and half its
 * width, and its pylons: where, and how high. The pylons stand between the boats' lanes.
 */
export const SPAN_BRIDGE = {
    ends: [-565, -155],
    across: 520,
    deck: 26,
    half: 5.25,
    pylons: [-432, -308],
    top: 78,
    /** Half a pylon's leg, and a pier's. */
    leg: 1.5,
    pier: 1.5
} as const;

/**
 * Where its road comes down to the ground at each end (owner, 2026-12-11: a bridge goes
 * somewhere): into the far shore's streets, and into the town beside the line.
 */
export const LANDINGS = { far: -660, near: -45, ground: 5.6 } as const;

/** How high the road is at `u`: level over the water, ramping down to the ground past each end. */
export const roadAt = (u: number): number => {
    const {
        ends: [far, near],
        deck
    } = SPAN_BRIDGE;
    if (u >= far && u <= near) return deck;
    const [end, landing] = u < far ? [far, LANDINGS.far] : [near, LANDINGS.near];
    const k = Math.max(0, Math.min(1, (u - end) / (landing - end)));
    return deck + (LANDINGS.ground - deck) * k;
};

/** The far shore the road lands on: a long quay with the city's blocks on it. */
export const FAR_SHORE = { u: [-724, -576], s: [318, 906] } as const;

/**
 * How it is built on the ride in: from the foot of its near ramp, out over the water to the far
 * shore, once the train is coming up on it (owner, 2026-12-11), and quickly, to be watched.
 */
export const WATERFRONT_BUILD: { focus: Vec3Tuple; shape: BuildShape } = {
    focus: WATERFRONT_FRAME.at([LANDINGS.near, LANDINGS.ground, SPAN_BRIDGE.across]),
    shape: { hold: 0, travel: 220, reach: 760, rise: 1.4, ease: 90 }
};

/** Where its piers stand, outside the main span: clear of the lanes and of the pylons. */
export const PIERS = [-545, -470, -405, -335, -215, -180] as const;

/** How high the cables hang at `u`: from each pylon's head, down to the deck midway and at the ends. */
export const cableAt = (u: number): number => {
    const {
        ends: [far, near],
        pylons: [a, b],
        deck,
        top
    } = SPAN_BRIDGE;
    const low = deck + 4;
    if (u >= a && u <= b) {
        const k = (u - (a + b) / 2) / ((b - a) / 2);
        return low + (top - low) * k * k;
    }
    const [pylon, end] = u < a ? [a, far] : [b, near];
    const k = Math.max(0, Math.min(1, (u - end) / (pylon - end)));
    return deck + 1 + (top - deck - 1) * k ** 1.6;
};

export const bridge = (blocks: Blocks) => {
    const {
        ends: [far, near],
        across,
        deck,
        half,
        pylons,
        top,
        leg,
        pier
    } = SPAN_BRIDGE;
    const put = putter(blocks, 0.61, top, WATER);
    box(put, [far, near], [deck - 1.5, deck], [across - half, across + half], Material.Concrete, 1.5);
    const sides = [across - half - leg, across + half + leg];
    for (const s of [across - half, across + half]) {
        for (let u = far + 3; u < near; u += 6) put(u, deck - 2.25, s, Material.Neon, 0.75);
        for (let u = far + 9; u < near; u += 18) {
            box(put, [u, u + 0.75], [deck, deck + 2.25], [s, s + 0.75], Material.Metal, 0.75);
            put(u, deck + 3, s, Material.Lantern, 1.5);
        }
    }
    for (const u of pylons) {
        for (const s of sides) box(put, [u - leg, u + leg], [WATER - 3, top], [s - leg, s + leg], Material.Stone, 1.5, true);
        for (const y of [deck - 5, 54, top - 3]) box(put, [u - 0.75, u + 0.75], [y, y + 3], [sides[0], sides[1]], Material.Stone, 1.5, true);
        for (const s of sides) {
            for (let y = deck + 4.5; y < top; y += 6) put(u + leg + 0.5, y, s, Material.Neon, 1.5);
            put(u, top + 1, s, Material.TailLight, 1.5);
        }
    }
    for (const s of sides) {
        // the cables: thick, with a lamp now and then, and the hangers down to the deck
        for (let u = far, i = 0; u <= near; u += 1.5, i++) put(u, cableAt(u), s, i % 5 ? Material.Metal : Material.Cool, 1.5);
        for (let u = far + 12; u < near - 6; u += 12) for (let y = deck; y < cableAt(u) - 1; y += 0.75) put(u, y, s, Material.Metal, 0.75);
    }
    ramps(put);
    for (const u of PIERS) box(put, [u - pier, u + pier], [WATER - 3, deck - 1.5], [across - pier * 2, across + pier * 2], Material.Concrete, 1.5, true);
};

/** The ramps down off each end, their lamps going on with them, and what the cables are tied to. */
const ramps = (put: Put) => {
    const {
        ends: [far, near],
        across,
        deck,
        half,
        leg
    } = SPAN_BRIDGE;
    for (const [end, landing] of [
        [far, LANDINGS.far],
        [near, LANDINGS.near]
    ]) {
        const way = Math.sign(landing - end);
        for (let d = 1.5; d < Math.abs(landing - end); d += 1.5) {
            const u = end + way * d;
            const y = roadAt(u);
            for (let s = across - half + 0.75; s < across + half; s += 1.5) put(u, y - 0.75, s, Material.Concrete, 1.5);
            for (const s of [across - half, across + half]) {
                if (d % 18 === 0) put(u, y + 2.5, s, Material.Lantern, 1.5);
                if (d % 6 === 0) put(u, y - 2, s, Material.Neon, 0.75);
            }
            // carried on a pier now and then, while there is room under it
            if (d % 24 === 0 && y > LANDINGS.ground + 4) box(put, [u - 0.75, u + 0.75], [WATER, y - 1.5], [across - 1.5, across + 1.5], Material.Concrete, 1.5, true);
        }
        for (const s of [across - half - leg, across + half + leg]) box(put, [end - 3, end + 3], [WATER, deck + 1.5], [s - 1.5, s + 1.5], Material.Stone, 1.5, true);
    }
};

/** The quay of the far shore and the blocks on it, with a way through for the road. */
export const shore = (blocks: Blocks) => {
    const random = rng(307);
    const {
        u: [back, front],
        s: [s0, s1]
    } = FAR_SHORE;
    const { across, half } = SPAN_BRIDGE;
    const put = putter(blocks, 0.43, LANDINGS.ground, WATER);
    // the quay: its edge to the water, its top a slab, lamps along it
    box(put, [front - 3, front], [WATER - 3, LANDINGS.ground - 1], [s0, s1], Material.Concrete, 3);
    box(put, [back, front], [LANDINGS.ground - 4, LANDINGS.ground - 1], [s0, s1], Material.Asphalt, 3);
    for (let s = s0 + 6; s < s1; s += 15) put(front - 1, LANDINGS.ground + 1, s, Material.Lantern, 1.5);
    // blocks in two rows, none in the road's way nor where a tower stands
    const clear = (a: number, b: number) => (b < across - half - 9 || a > across + half + 9) && FAR_TOWERS.every((t) => b < t.s - 3 || a > t.s + t.wide + 3);
    for (const face of [front - 12, front - 70, front - 112]) {
        for (let s = s0 + 6; s < s1 - 18;) {
            const wide = 15 + Math.floor(random() * 4) * 3;
            const storeys = 3 + Math.floor(random() * 8);
            const seed = random();
            const style = { ...styleOf(random, storeys), neon: random() < 0.5 };
            if (s + wide < s1 && (face < front - 12 || clear(s, s + wide)))
                if (s + wide < across - half - 9 || s > across + half + 9)
                    Frontage.of({ side: -1, s0: s, s1: s + wide, storeys, depth: 24, seed, style }, { floor: LANDINGS.ground - 1, face: -face }).far(blocks);
            s += wide + 6;
        }
    }
};

/** The towers on the far shore: where each stands (`u` of its front, `s`), how wide and tall. */
export const FAR_TOWERS: readonly { u: number; s: number; wide: number; storeys: number }[] = [
    { u: -610, s: 350, wide: 27, storeys: 24 },
    { u: -660, s: 430, wide: 21, storeys: 32 },
    { u: -595, s: 610, wide: 24, storeys: 20 },
    { u: -655, s: 700, wide: 30, storeys: 28 },
    { u: -620, s: 860, wide: 21, storeys: 18 }
];

export const towers = (blocks: Blocks) => {
    const random = rng(211);
    FAR_TOWERS.forEach(({ u, s, wide, storeys }) => {
        const tower: Building = {
            side: -1,
            s0: s,
            s1: s + wide,
            storeys,
            depth: wide,
            seed: random(),
            style: { ...styleOf(random, storeys), neon: true, antenna: true }
        };
        // its lit face to the water, and the train
        Frontage.of(tower, { floor: LANDINGS.ground - 1, face: -u }).far(blocks);
    });
};

let memo: Block[] | undefined;

/** Every cube of it, on its own grid. */
export const waterfrontBlocks = (): Block[] => {
    if (memo) return memo;
    const blocks = new Blocks({ origin: [0, WATER, 0] });
    bridge(blocks);
    towers(blocks);
    shore(blocks);
    return (memo = blocks.out);
};

/** Packed for the town shader, in the world. */
export const waterfrontCubes = () => packBlocks(waterfrontBlocks(), WATERFRONT_FRAME);
