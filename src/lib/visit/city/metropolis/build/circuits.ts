/**
 * The circuit skyline (owner, 2026-12-10: the far wards as circuits too, bigger, with a lot of
 * variety): giant parts of a computer standing out of the water beyond the far shore, as the
 * ride in sees them: processors under heat sinks, memory boards on edge, capacitors, stacked
 * dies, wound coils and transistors on their legs. Bigger the farther back they stand. Seen,
 * never walked: the wards stay as they are.
 *
 * Laid on the waterfront's grid: `u` along the way (under 0 toward the city), `s` across. Pure.
 */
import { rng } from '#lib/core/data/rng';
import { box, putter, type Put } from '#lib/engine/voxels/facade';
import { Blocks, Material, packBlocks, type Block, type MaterialId } from '#lib/engine/voxels/town';
import { WATER } from '#lib/visit/city/metropolis/life/city-traffic';
import { WATERFRONT_FRAME } from '#lib/visit/city/metropolis/skyline/waterfront';

export const PARTS = ['processor', 'memory', 'capacitor', 'dies', 'coil', 'transistor'] as const;
type PartKind = (typeof PARTS)[number];

/** One of them: what it is, where its middle stands, how wide and how high. */
export type Giant = { kind: PartKind; u: number; s: number; wide: number; high: number };

/** The ground they stand on, and the rows of them, nearest first: where, and how high. */
export const SKYLINE = {
    s: [130, 1030],
    rows: [
        { u: -800, high: [95, 140] },
        { u: -915, high: [145, 210] },
        { u: -1040, high: [215, 270] },
        { u: -1170, high: [260, 310] }
    ],
    apart: 148
} as const;

/** The side of their cubes: they are huge and far off. */
const CUBE = 6;

export const GIANTS: readonly Giant[] = (() => {
    const random = rng(401);
    const [from, to] = SKYLINE.s;
    const out: Giant[] = [];
    SKYLINE.rows.forEach(({ u, high: [low, most] }, row) => {
        // each row set off from the one before, so none hides straight behind another
        for (let s = from + ((row * 61) % SKYLINE.apart), n = 0; s < to; s += SKYLINE.apart, n++)
            out.push({
                // stepping through the kinds two at a time and shifted a row: neighbours differ
                kind: PARTS[(n + row * 2) % PARTS.length],
                u: u + (random() - 0.5) * 36,
                s: s + (random() - 0.5) * 30,
                wide: 60 + Math.floor(random() * 7) * CUBE,
                high: low + random() * (most - low)
            });
    });
    return out;
})();

type Build = (put: Put, giant: Giant, random: () => number) => void;

type Span = [number, number];

/**
 * The twelve edges of a box, lit: what makes a shape read through the haze. Laid before what it
 * outlines, whose cubes then leave these be.
 */
const edges = (put: Put, u: Span, y: Span, s: Span, material: MaterialId) => {
    const ends = ([a, b]: Span): Span[] => [
        [a, a + CUBE],
        [b - CUBE, b]
    ];
    for (const du of ends(u)) for (const ds of ends(s)) box(put, du, y, ds, material, CUBE);
    for (const dy of ends(y)) {
        for (const ds of ends(s)) box(put, u, dy, ds, material, CUBE);
        for (const du of ends(u)) box(put, du, dy, s, material, CUBE);
    }
};

/** A square of cubes lying flat at height `y`. */
const plate = (put: Put, u: number, s: number, half: number, y: number, material: MaterialId) =>
    box(put, [u - half, u + half], [y, y + CUBE], [s - half, s + half], material, CUBE);

/** A round wall of cubes, from `y0` to `y1`; `skin` says what each is. */
const drum = (put: Put, u: number, s: number, radius: number, [y0, y1]: [number, number], skin: (du: number, ds: number, y: number) => MaterialId) => {
    for (let du = -radius; du <= radius; du += CUBE)
        for (let ds = -radius; ds <= radius; ds += CUBE) {
            const out = Math.hypot(du, ds);
            if (out > radius + 1 || out < radius - CUBE) continue;
            for (let y = y0 + CUBE / 2; y < y1; y += CUBE) put(u + du, y, s + ds, skin(du, ds, y), CUBE);
        }
};

/** A processor on its lit pins: the package outlined, and over it a heat sink with lit tips. */
const processor: Build = (put, { u, s, wide, high }) => {
    const half = wide / 2;
    const body = high * 0.42;
    const lift = CUBE * 2;
    const pin = (du: number, ds: number) => box(put, [u + du, u + du + CUBE], [WATER, lift], [s + ds, s + ds + CUBE], Material.Lantern, CUBE);
    for (let at = -half + CUBE; at < half; at += CUBE * 2)
        for (const side of [-half, half - CUBE]) {
            pin(at, side);
            pin(side, at);
        }
    const x: Span = [u - half, u + half];
    const z: Span = [s - half, s + half];
    edges(put, x, [lift, body], z, Material.Neon);
    box(put, x, [lift, body], z, Material.Chip, CUBE, true);
    const fins: Span = [s - half + CUBE * 2, s + half - CUBE * 2];
    for (let at = u - half + CUBE * 2; at < u + half - CUBE * 2; at += CUBE * 2) {
        box(put, [at, at + CUBE], [high - CUBE, high], fins, Material.Cool, CUBE);
        box(put, [at, at + CUBE], [body, high], fins, Material.Metal, CUBE, true);
    }
};

/** Boards of memory standing on edge one behind another, lit round, black chips on them. */
const memory: Build = (put, { u, s, wide, high }, random) => {
    const z: Span = [s - wide / 2, s + wide / 2];
    for (let k = -1; k <= 1; k++) {
        const x = u + k * CUBE * 4;
        const tall = high * (k === 0 ? 1 : 0.7 + random() * 0.2);
        box(put, [x, x + CUBE], [WATER, CUBE * 2], z, Material.Lantern, CUBE);
        edges(put, [x, x + CUBE], [CUBE * 2, tall], z, Material.Neon);
        box(put, [x, x + CUBE], [CUBE * 2, tall], z, Material.Board, CUBE, true);
        for (let y = CUBE * 4; y < tall - CUBE * 3; y += CUBE * 5)
            for (let at = z[0] + CUBE; at < z[1] - CUBE * 2; at += CUBE * 4) {
                box(put, [x + CUBE, x + CUBE * 2], [y, y + CUBE * 3], [at, at + CUBE * 3], Material.Chip, CUBE);
                if (random() < 0.3) put(x + CUBE * 2.5, y + CUBE * 3.5, at, Material.Cool, CUBE);
            }
    }
};

/** A can: lit bands round it, a lit stripe down the side you see, a scored metal cap. */
const capacitor: Build = (put, { u, s, wide, high }) => {
    const radius = wide / 2.4;
    drum(put, u, s, radius, [WATER, high], (du, ds, y) => {
        if ([0.12, 0.74, 0.82].some((k) => Math.abs(y - high * k) < CUBE / 2) || y > high - CUBE) return Material.Neon;
        return du > radius * 0.7 && Math.abs(ds) < CUBE * 1.5 ? Material.Cool : Material.Awning;
    });
    for (let du = -radius; du <= radius; du += CUBE)
        for (let ds = -radius; ds <= radius; ds += CUBE) {
            const scored = Math.abs(du) < CUBE / 2 || Math.abs(ds) < CUBE / 2;
            if (Math.hypot(du, ds) <= radius) put(u + du, high, s + ds, scored ? Material.Trim : Material.Metal, CUBE);
        }
};

/** Dies stacked into a stepped tower, each one's edges lit, gold balls between. */
const dies: Build = (put, { u, s, wide, high }, random) => {
    const layers = Math.floor(high / (CUBE * 4));
    for (let k = 0; k <= layers; k++) {
        const y = WATER + k * CUBE * 4;
        const half = (wide / 2) * (1 - (k / (layers + 1)) * 0.6);
        const lit = random() < 0.5 ? Material.Warm : Material.Cool;
        const slab: [Span, Span, Span] = [
            [u - half, u + half],
            [y, y + CUBE * 2],
            [s - half, s + half]
        ];
        edges(put, ...slab, lit);
        box(put, ...slab, Material.Chip, CUBE, true);
        if (k === layers) continue;
        for (const du of [-half * 0.6, half * 0.6])
            for (const ds of [-half * 0.6, half * 0.6]) {
                const ball: Span = [y + CUBE * 2, y + CUBE * 4];
                box(put, [u + du, u + du + CUBE], ball, [s + ds, s + ds + CUBE], Material.Gold, CUBE);
            }
    }
};

/** A coil: glowing turns wound round a dark core, on a base. */
const coil: Build = (put, { u, s, wide, high }) => {
    const radius = wide / 2.2;
    plate(put, u, s, radius + CUBE, WATER, Material.Chip);
    drum(put, u, s, radius * 0.45, [WATER, high], () => Material.Trim);
    for (let y = CUBE * 3; y < high - CUBE; y += CUBE * 3) drum(put, u, s, radius, [y, y + CUBE], () => Material.Lantern);
    plate(put, u, s, radius * 0.5, high, Material.Cool);
};

/** A transistor: three long lit legs, an outlined black body on them and a tab with its hole. */
const transistor: Build = (put, { u, s, wide, high }) => {
    const half = wide / 2;
    const knee = high * 0.4;
    const top = high * 0.78;
    for (const at of [-half * 0.7, 0, half * 0.7]) {
        const leg: Span = [s + at - CUBE / 2, s + at + CUBE / 2];
        box(put, [u, u + CUBE], [WATER, knee], leg, Material.Lantern, CUBE);
    }
    const body: [Span, Span, Span] = [
        [u - CUBE * 2, u + CUBE * 2],
        [knee, top],
        [s - half, s + half]
    ];
    edges(put, ...body, Material.Neon);
    box(put, ...body, Material.Chip, CUBE, true);
    for (let y = top; y < high; y += CUBE)
        for (let at = -half + CUBE; at < half - CUBE / 2; at += CUBE)
            if (Math.hypot(at, y - (top + high) / 2) > CUBE * 1.5) put(u - CUBE, y + CUBE / 2, s + at, Material.Metal, CUBE);
    for (let at = -half + CUBE * 1.5; at < half - CUBE; at += CUBE * 2) put(u + CUBE * 2.5, (knee + top) / 2, s + at, Material.Warm, CUBE);
};

const BUILDS: Record<PartKind, Build> = { processor, memory, capacitor, dies, coil, transistor };

let memo: Block[] | undefined;

/** Every cube of the skyline, on the waterfront's grid. */
export const circuitBlocks = (): Block[] => {
    if (memo) return memo;
    const blocks = new Blocks({ origin: [0, WATER, 0] });
    const random = rng(409);
    for (const giant of GIANTS) giantOf(blocks, giant, random);
    return (memo = blocks.out);
};

/** One giant part of the skyline, laid by itself on the waterfront's grid. */
export const giantOf = (blocks: Blocks, giant: Giant, random: () => number) => BUILDS[giant.kind](putter(blocks, random(), giant.high, WATER), giant, random);

/** The grid's floor the giants stand on. */
export const CIRCUIT_FLOOR = WATER;

/** Packed for the town shader, in the world. */
export const circuitCubes = () => packBlocks(circuitBlocks(), WATERFRONT_FRAME);
