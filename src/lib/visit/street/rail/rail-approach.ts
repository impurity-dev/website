/**
 * The way in by rail, from far off to the tunnel: the viaduct out past where the street's own
 * ends, and either side of it a town built like the inside of a computer (the owner,
 * 2026-12-07): the ground a circuit board, and on it processors under their heat sinks, memory
 * sticks in banks, capacitors and stacked dies, between a few houses. On the city's side (the
 * windows you look out of) nothing stands as high as your eyes, so the city is seen over it;
 * the tall ones are behind you, and grow taller the nearer you come. Laid beside a straight
 * line, then bent with it (`line.ts`). Pure.
 */
import { rng } from '#lib/core/data/rng';
import { Blocks, Material, type Block, type MaterialId } from '#lib/engine/voxels/town';
import { box, COARSE, FINE, FLOOR, LINE, putter, RAIL, type Put } from '#lib/visit/street/layout';
import { BEND, onLine, bendAt } from '#lib/visit/street/ways/line';
import { landmarks, overlooks, quayLamps, taken } from '#lib/visit/street/town/landmarks';
import { ROADS } from '#lib/visit/street/ways/traffic';
import { towered } from './entrance';
import { TRAIN } from '#lib/visit/street/ways/train';

/**
 * The town: how far past the line's end it goes; how far toward the city its quay is, and how
 * far it goes behind you; the highest a roof on the city's side may be; how far apart the
 * streets across it are; and its rows on the city's side, by how far from the line each begins.
 */
export const TOWN = {
    past: 160,
    coast: 216,
    behind: 132,
    roof: FLOOR + 15,
    cross: 72,
    rows: [13, 38, 63, 82, 101, 122, 143, 166, 190]
} as const;

/**
 * How the town is laid down ahead of the train: how far ahead a structure starts, how much
 * sooner the board under it does, the train's pace, how far apart in time neighbours start, and
 * how long the climb takes (easing over this height). Mirrored in the `ahead` WGSL chunk (a
 * test keeps the numbers equal).
 */
export const AHEAD = {
    lead: 270,
    board: 80,
    pace: 70,
    stagger: 1.6,
    rise: 1.8,
    ease: 14
} as const;

const FAR = COARSE * 2;
const GROUND = COARSE * 4;

/** The viaduct from where it begins to bend to where the town ends: deck, rails, pillars, wire posts. */
const viaduct = (blocks: Blocks) => {
    const put = putter(blocks, 0.37, RAIL.y + 4);
    const to = LINE.start + TOWN.past;
    const deck: [number, number] = [RAIL.s - 4.5, RAIL.s + 4.5];
    box(put, [BEND.from, to], [RAIL.y + FINE - 2 * COARSE, RAIL.y + FINE], deck, Material.Concrete, COARSE);
    for (const ds of [-2.25, 2.25]) box(put, [BEND.from, to], [RAIL.y, RAIL.y + FINE * 2], [RAIL.s + ds - 0.375, RAIL.s + ds + 0.375], Material.Metal);
    for (let u = BEND.from + 6; u < to; u += 18) {
        box(put, [u - 1.5, u + 1.5], [FLOOR, RAIL.y - 1.5], [RAIL.s - 1.5, RAIL.s + 1.5], Material.Concrete, COARSE);
        box(put, [u, u + FINE], [RAIL.y, RAIL.y + TRAIN.high + 4], [RAIL.s + 5.25, RAIL.s + 6], Material.Metal);
        box(put, [u, u + FINE], [RAIL.y + TRAIN.high + 3.25, RAIL.y + TRAIN.high + 4], [RAIL.s - 1, RAIL.s + 6], Material.Metal);
    }
};

/** Whether `u` along the way is in one of the streets that cross the town. */
const crossing = (u: number) => ((u % TOWN.cross) + TOWN.cross) % TOWN.cross < GROUND;

/**
 * The ground the town stands on, out to its quay on the city's side: circuit board, the lane by the
 * viaduct, the roads the cars take (`traffic.ts`) and the streets across. At the water's edge a
 * stone lip with its lamps.
 */
const ground = (blocks: Blocks) => {
    const put = putter(blocks, 0.13, FLOOR + 1);
    for (let u = LINE.tunnel + GROUND / 2; u < LINE.start + TOWN.past; u += GROUND)
        for (let d = -TOWN.coast + GROUND / 2; d < TOWN.behind; d += GROUND) {
            const road = Math.abs(Math.abs(d) - 10) < GROUND / 2 || ROADS.from.some((from) => Math.abs(d + from) < GROUND / 2) || crossing(u);
            put(u, FLOOR - GROUND / 2, RAIL.s + d, road ? Material.Asphalt : Material.Board, GROUND);
        }
    const edge = RAIL.s - TOWN.coast;
    for (let u = LINE.tunnel; u < LINE.start + TOWN.past; u += FAR) put(u, FLOOR + FAR / 2, edge, Material.Stone, FAR);
    quayLamps(put, TOWN.coast, LINE.tunnel, LINE.start + TOWN.past);
};

/** A tree: a trunk and a round crown over it. */
const tree = (blocks: Blocks, u: number, s: number, seed: number) => {
    const put = putter(blocks, seed, FLOOR + 9);
    box(put, [u, u + COARSE], [FLOOR, FLOOR + 3], [s, s + COARSE], Material.Trim, COARSE);
    for (const [du, y, ds] of [
        [0, 1, 0],
        [-1, 0, 0],
        [1, 0, 0],
        [0, 0, -1],
        [0, 0, 1],
        [0, 0, 0],
        [0, 2, 0]
    ])
        put(u + du * COARSE, FLOOR + 3.75 + y * COARSE, s + ds * COARSE, Material.Leaf, COARSE);
};

/** One house or shop: walls with lit windows toward the line, its sides, and a stepped roof. */
const house = (put: Put, { u, wide, near, deep, high, side, size, random }: Plot) => {
    const face = RAIL.s + side * near;
    const back = RAIL.s + side * (near + deep);
    const [s0, s1] = side < 0 ? [back, face] : [face, back];
    const front = side < 0 ? s1 - size / 2 : s0 + size / 2;
    const shop = random() < 0.25;
    // now and then an advert covers the end you come up on, or the front toward the line
    const advert = random() < 0.2 && high >= size * 2;
    const fronted = advert && random() < 0.6;
    const wall = (x: number, y: number, row: number, col: number): MaterialId => {
        if (fronted && row > 0) return Material.Billboard;
        if (shop && row === 0) return col % 3 === 0 ? Material.Metal : Material.Warm;
        if (shop && row === 1) return Material.Awning;
        if (row % 3 === 1 && col % 2 === 1) return Math.sin(x * 12.9 + y * 7.7) > 0.2 ? Material.Warm : Material.Glass;
        return Material.Concrete;
    };
    for (let y = FLOOR + size / 2, row = 0; y < FLOOR + high; y += size, row++) {
        for (let x = u + size / 2, col = 0; x < u + wide; x += size, col++) put(x, y, front, wall(x, y, row, col), size);
        // the sides, the one you come up on lit here and there too
        for (let s = s0 + size / 2, col = 0; s < s1; s += size, col++)
            for (const x of [u + size / 2, u + wide - size / 2]) {
                const yours = x > u + size;
                const lit = yours && row % 2 === 1 && col % 2 === 1;
                const board = yours && advert && !fronted && row > 0;
                put(x, y, s, board ? Material.Billboard : lit ? Material.Warm : Material.Concrete, size);
            }
    }
    // the roof, stepped in from the front and back toward its ridge: tiled in colour on some
    const tiles = random() < 0.45 ? Material.Awning : Material.Roof;
    let top = FLOOR + high;
    for (let step = 0; step < 2; step++) {
        const y = FLOOR + high + step * size + size / 2;
        const [r0, r1] = [s0 + step * size * 1.5, s1 - step * size * 1.5];
        if (r1 - r0 < size) break;
        box(put, [u, u + wide], [y - size / 2, y + size / 2], [r0, r1], tiles, size, true);
        top = y + size / 2;
    }
    // a water tank or a lit vent on the ridge
    if (random() < 0.45) put(u + wide * random(), top + COARSE / 2, (s0 + s1) / 2, random() < 0.5 ? Material.Metal : Material.Cool, COARSE);
    // now and then a sign stood up at the corner you come up on
    if (random() < 0.18) for (let y = FLOOR + size * 1.5; y < FLOOR + high; y += size) put(u + wide - size / 2, y, front - side * size, Material.Neon, size);
};

type Plot = {
    u: number;
    wide: number;
    /** How far from the line its front is, and how deep it goes from there. */
    near: number;
    deep: number;
    high: number;
    side: 1 | -1;
    /** Its cubes: coarser the further off. */
    size: number;
    random: () => number;
};

/**
 * The faces of a block that can be seen: its front (toward the line), both ends and its top.
 * `skin` says what each cube is, by its column and row on the face.
 */
const shell = (put: Put, { u, wide, s0, s1, y0, high, side, size }: Box, skin: (col: number, row: number, top: boolean) => MaterialId) => {
    const front = side < 0 ? s1 - size / 2 : s0 + size / 2;
    const rows = Math.max(1, Math.round(high / size));
    for (let row = 0; row < rows; row++) {
        const y = y0 + (row + 0.5) * size;
        for (let x = u + size / 2, col = 0; x < u + wide; x += size, col++) put(x, y, front, skin(col, row, false), size);
        for (let s = s0 + size / 2, col = 0; s < s1; s += size, col++) for (const x of [u + size / 2, u + wide - size / 2]) put(x, y, s, skin(col, row, false), size);
    }
    const lid = y0 + (rows - 0.5) * size;
    for (let x = u + size / 2, col = 0; x < u + wide; x += size, col++) for (let s = s0 + size / 2, row = 0; s < s1; s += size, row++) put(x, lid, s, skin(col, row, true), size);
};

type Box = {
    u: number;
    wide: number;
    s0: number;
    s1: number;
    y0: number;
    high: number;
    side: 1 | -1;
    size: number;
};

/** Where a plot's block stands across the line. */
const span = ({ near, deep, side }: Plot) => (side < 0 ? { s0: RAIL.s - near - deep, s1: RAIL.s - near } : { s0: RAIL.s + near, s1: RAIL.s + near + deep });

/**
 * A processor: a low black package with gold pins out of all four sides, and on it either the
 * bright square of its lid with its cores lit round it, or a heat sink's fins.
 */
const processor = (put: Put, plot: Plot) => {
    const { u, wide, high, side, size, random } = plot;
    const { s0, s1 } = span(plot);
    const body = size * 2;
    const [x0, x1, z0, z1] = [u + size, u + wide - size, s0 + size, s1 - size];
    for (let x = x0 + size / 2, n = 0; x < x1; x += size, n++) if (n % 2 === 0) for (const s of [s0 + size / 2, s1 - size / 2]) put(x, FLOOR + size / 2, s, Material.Gold, size);
    for (let s = z0 + size / 2, n = 0; s < z1; s += size, n++)
        if (n % 2 === 0) for (const x of [u + size / 2, u + wide - size / 2]) put(x, FLOOR + size / 2, s, Material.Gold, size);
    const cols = Math.round((x1 - x0) / size);
    const rows = Math.round((z1 - z0) / size);
    shell(put, { u: x0, wide: x1 - x0, s0: z0, s1: z1, y0: FLOOR, high: body, side, size }, (col, row, top) => {
        if (!top) return Material.Chip;
        const edge = Math.min(col, row, cols - 1 - col, rows - 1 - row);
        if (edge === 0) return Material.Chip;
        if (edge === 1) return (col + row) % 2 ? Material.Cool : Material.Chip;
        return Material.Metal;
    });
    if (high - body < size * 2 || random() < 0.5) return;
    for (let x = x0 + size * 2.5; x < x1 - size * 2; x += size * 2)
        for (let y = FLOOR + body + size / 2; y < FLOOR + high; y += size) for (let s = z0 + size * 2.5; s < z1 - size * 2; s += size) put(x, y, s, Material.Metal, size);
};

/**
 * A bank of memory sticks standing one behind another with air between: thin dark boards, their
 * gold contacts at the foot, black chips in a row on both faces.
 */
const memory = (put: Put, plot: Plot) => {
    const { u, wide, deep, high, side, size, random } = plot;
    const { s0, s1 } = span(plot);
    const apart = size * 4;
    const sticks = Math.max(1, Math.floor(deep / apart));
    const tall = Math.max(size * 3, Math.min(high, size * 7));
    for (let k = 0; k < sticks; k++) {
        const s = side < 0 ? s1 - size * 1.5 - k * apart : s0 + size * 1.5 + k * apart;
        const busy = random();
        for (let x = u + size / 2, col = 0; x < u + wide; x += size, col++)
            for (let y = FLOOR + size / 2, row = 0; y < FLOOR + tall; y += size, row++) {
                // the notch its contacts are keyed with
                if (row === 0 && col === Math.round(wide / size / 2)) continue;
                put(x, y, s, row === 0 ? Material.Gold : Material.Board, size);
                if (row < 2 || y > FLOOR + tall - size || col % 4 === 3 || col % 4 === 0) continue;
                const led = col % 4 === 1 && row === 2 && busy < 0.6;
                for (const out of [s - size, s + size]) put(x, y, out, led ? Material.Cool : Material.Chip, size);
            }
    }
};

/** A cluster of capacitors: round cans, a pale stripe down each, a metal cap scored across. */
const capacitors = (put: Put, plot: Plot) => {
    const { u, wide, high, size, random } = plot;
    const { s0, s1 } = span(plot);
    const radius = Math.max(size * 2, Math.min(wide, s1 - s0) / 2 - size);
    for (let x = u + radius; x <= Math.max(u + radius, u + wide - radius); x += radius * 2 + size) {
        const tall = Math.max(size * 3, high * (0.6 + 0.4 * random()));
        const s = (s0 + s1) / 2;
        for (let dx = -radius; dx <= radius; dx += size)
            for (let ds = -radius; ds <= radius; ds += size) {
                const out = Math.hypot(dx, ds);
                if (out > radius + size * 0.25) continue;
                const rim = out > radius - size;
                if (rim)
                    for (let y = FLOOR + size / 2; y < FLOOR + tall - size; y += size)
                        put(x + dx, y, s + ds, dx < 0 && Math.abs(ds) < size ? Material.Stone : Material.Awning, size);
                const scored = Math.abs(dx) < size / 2 || Math.abs(ds) < size / 2;
                put(x + dx, FLOOR + tall - size / 2, s + ds, scored && !rim ? Material.Trim : Material.Metal, size);
            }
    }
};

/** Dies stacked one on another with gold between and air at their edges, a few of each lit. */
const stack = (put: Put, plot: Plot) => {
    const { u, wide, high, side, size, random } = plot;
    const { s0, s1 } = span(plot);
    const lit = random() < 0.5 ? Material.Warm : Material.Cool;
    for (let y0 = FLOOR, layer = 0; y0 + size <= FLOOR + high + 0.01; y0 += size * 2, layer++) {
        shell(put, { u, wide, s0, s1, y0, high: size, side, size }, (col, _row, top) => (!top && (col + layer) % 4 === 1 ? lit : Material.Chip));
        // the gold balls it stands on, set in from its edge
        if (y0 + size * 2 <= FLOOR + high)
            for (let x = u + size * 1.5; x < u + wide - size; x += size * 2) for (const s of [s0 + size * 1.5, s1 - size * 1.5]) put(x, y0 + size * 1.5, s, Material.Gold, size);
    }
};

/** One of the town's structures, by lot: circuitry, with a house here and there. */
const structure = (put: Put, plot: Plot) => {
    const lot = plot.random();
    if (lot < 0.3) return processor(put, plot);
    if (lot < 0.58) return memory(put, plot);
    if (lot < 0.74) return capacitors(put, plot);
    if (lot < 0.9) return stack(put, plot);
    house(put, plot);
};

/**
 * The city's side of the line: structures of many sizes packed in rows out to the quay, from
 * low sheds to long halls, trees in the gaps, all under your eyes.
 */
const lowTown = (blocks: Blocks) => {
    const random = rng(23);
    const top = TOWN.roof - FLOOR;
    // rows clear of the roads between them
    TOWN.rows.forEach((near, row) => {
        // fine as far out as their shapes are read from the train
        const size = row < 3 ? COARSE : FAR;
        let u = LINE.tunnel + 4;
        while (u < LINE.start + TOWN.past) {
            // now and then a hall far longer than its neighbours
            const wide = random() < 0.12 ? 24 + Math.floor(random() * 3) * 3 : 6 + Math.floor(random() * 4) * 3;
            if (crossing(u) || crossing(u + wide) || crossing(u + wide / 2)) {
                u += GROUND;
                continue;
            }
            // the ground kept for the pieces of a computer (`landmarks.ts`)
            if (taken(u, u + wide + 3, near, near + 17) || towered(u, u + wide, -near - 16, -near)) {
                u += wide + 1.5;
                continue;
            }
            // before one of those, only flat packages, so it is seen over them
            const low = overlooks(u, u + wide, near);
            if (random() > 0.05) {
                // squared, so most are low and a few reach the most they may
                const high = 3 + (top - 3 - size * 2) * random() ** 1.5;
                (low ? processor : structure)(putter(blocks, random(), FLOOR + high), {
                    u,
                    wide,
                    near: near + random() * 3,
                    deep: 8 + random() * 5,
                    high: low ? size * 2 : Math.max(size * 2, Math.floor(high / size) * size),
                    side: -1,
                    size,
                    random
                });
            } else if (!low) tree(blocks, u + wide / 2, RAIL.s - near - 6, random());
            const gap = 1.5 + Math.floor(random() * 3) * 1.5;
            if (gap > 3 && !low) tree(blocks, u + wide + 1.5, RAIL.s - near - 2, random());
            u += wide + gap;
        }
    });
};

/** How near the town's end at the tunnel `u` is: 0 far out, 1 there. */
export const nearness = (u: number) => 1 - Math.min(1, Math.max(0, (u - LINE.tunnel) / (LINE.start - LINE.tunnel)));

/** Behind you: the same, gone tall, and taller the nearer the city you come. */
const tallTown = (blocks: Blocks) => {
    const random = rng(29);
    for (const near of [16, 44, 72, 102]) {
        let u = LINE.tunnel + 4;
        while (u < LINE.start + TOWN.past) {
            const wide = 9 + Math.floor(random() * 6) * 3;
            if (random() > 0.08 && !towered(u, u + wide, near, near + 18)) {
                const most = 18 + nearness(u) ** 1.5 * 90 + (near > 40 ? 18 : 0);
                const high = Math.max(2, Math.round((most * (0.2 + 0.8 * random())) / FAR)) * FAR;
                structure(putter(blocks, random(), FLOOR + high), {
                    u,
                    wide,
                    near: near + random() * 6,
                    deep: 12,
                    high,
                    side: 1,
                    size: FAR,
                    random
                });
            }
            u += wide + 4.5;
        }
    }
};

/** Poles and their wires along the near lane, and a lit vending machine now and then. */
const furniture = (blocks: Blocks) => {
    const put = putter(blocks, 0.71, FLOOR + 14);
    const s = RAIL.s - 8.5;
    for (let u = LINE.tunnel + 10; u < LINE.start + TOWN.past; u += 24) {
        box(put, [u, u + FINE], [FLOOR, FLOOR + 13.5], [s, s + FINE], Material.Trim);
        box(put, [u, u + FINE], [FLOOR + 12.75, FLOOR + 13.5], [s - 1.5, s + 2.25], Material.Trim);
        for (let x = u + FAR; x < u + 24; x += FAR) put(x, FLOOR + 13.5, s, Material.Trim, FINE / 2);
        if (Math.round(u / 24) % 3 === 0) box(put, [u + 3, u + 4.5], [FLOOR, FLOOR + 4.5], [s - 3, s - 1.5], Material.Cool);
        if (Math.round(u / 24) % 5 === 0) put(u + 9, FLOOR + 5, s - 2, Material.Lantern, COARSE);
        // a lamp over each road
        for (const road of ROADS.from) {
            const kerb = RAIL.s - road + 3.375;
            box(put, [u + 12, u + 12 + FINE], [FLOOR, FLOOR + 7.5], [kerb, kerb + FINE], Material.Trim);
            put(u + 12, FLOOR + 7.875, kerb - FINE, Material.Warm, FINE);
        }
    }
};

/** Everything beside the line on the way in, bent with it. */
export const approachBlocks = (): Block[] => {
    const blocks = new Blocks({ origin: [0, FLOOR, 0] });
    viaduct(blocks);
    furniture(blocks);
    lowTown(blocks);
    landmarks(blocks);
    tallTown(blocks);
    ground(blocks);
    return blocks.out.map((b) => ({
        ...b,
        at: onLine(b.at),
        // the cube's own x runs against `u` (`STREET_FRAME`), so it turns the other way
        turn: -bendAt(b.at[0]).heading
    }));
};
