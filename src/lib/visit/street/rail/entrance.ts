/**
 * The building the line runs into on the way in, and the taller ones round it (the owner,
 * 2026-12-08: it was too flat and stood alone): ribs and ledges standing out of its faces, a
 * stepped portal round the tunnel's mouth, two setbacks and a mast, and towers that rise toward
 * it. Part of the street's own cubes, so it is there from far off. Pure.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { Blocks, Material, type MaterialId } from '#lib/engine/voxels/town';
import { BORE, box, COARSE, FLOOR, HALF, LINE, putter, RAIL, type Put } from '#lib/visit/street/layout';

type Range = [number, number];

/** The block over the tunnel: its back, its face toward the way in, how far each side, its roof. */
export const HOUSE = {
    back: HALF + 78,
    face: LINE.tunnel,
    half: 22,
    top: RAIL.y + 34
} as const;

/**
 * How far short of the band's edge the back of each block behind the right-hand row stands, in
 * turn: those blocks are what the train comes at, so they step in and out.
 */
export const BACK_INSETS = [0, 12, 4.5, 18, 7.5] as const;

/**
 * The towers round it: where each stands along the line, how far off it (toward the city is
 * negative), and how high. Clear of the town's roads and cross streets.
 */
export const TOWERS: readonly { u: Range; d: Range; high: number }[] = [
    { u: [96, 108], d: [-52.5, -37.5], high: 69 },
    { u: [108, 123], d: [-28.5, -15], high: 42 },
    { u: [126, 141], d: [-52.5, -39], high: 54 },
    { u: [165, 177], d: [-30, -16.5], high: 33 },
    { u: [96, 111], d: [30, 48], high: 96 },
    { u: [117, 132], d: [13.5, 27], high: 66 },
    { u: [126, 141], d: [39, 54], high: 81 },
    { u: [153, 168], d: [15, 30], high: 51 },
    { u: [192, 204], d: [18, 30], high: 39 }
];

/**
 * The tower that welcomes you (owner, 2026-12-17): well out along the line, so it is seen long
 * before the tunnel, on the city's side, broad and tall, with its sign across the face the train
 * comes at (`u1`). The eyes follow it up as it comes (`welcomeLook`, `stands.ts`).
 */
export const WELCOME = { u: [220, 248], d: [-110, -62], high: 140 } as const satisfies {
    u: Range;
    d: Range;
    high: number;
};

/**
 * The billboard on it (owner, 2026-12-17): a wide board standing `jut` out from the tower's face on
 * arms, over its top, wider than the tower so that its words can be read from far out, with small
 * lamps along its foot shining up the face the train comes at.
 */
export const WELCOME_FACE = {
    /** How far the board stands out from the tower, and how thick it is. */
    jut: 14,
    thick: 1.5,
    /** The face of the board toward the train, the middle of it across the line, how far it spreads. */
    u: WELCOME.u[1] + 14 + 1.5,
    s: RAIL.s + (-148 - 40) / 2,
    board: { d: [-148, -40], up: [93, 133] },
    /** Where the arms leave the tower (off the line): inside its width, three of them. */
    arms: [-104, -86, -68],
    /** Up from the floor: the line above the title, the title, the line under it. */
    lines: [125, 113, 100],
    /** Where the eyes go: the title, a little over it, so the top of the tower is in view. */
    look: 122,
    /** How many lamps along the foot of the board, how high their light climbs and how wide it lands. */
    lamps: { count: 7, climb: 30, radius: 7 }
} as const;

/** Where each lamp at the foot of the board is (`[u, y, s]` on the street's grid). */
export const welcomeLamps = (): Vec3Tuple[] => {
    const { d, up } = WELCOME_FACE.board;
    const { count } = WELCOME_FACE.lamps;
    return Array.from({ length: count }, (_, i) => [WELCOME_FACE.u + 1, FLOOR + up[0] - 2.25, RAIL.s + d[0] + ((d[1] - d[0]) * (i + 0.5)) / count]);
};

/** Whether ground from `u0` to `u1` along, `d0` to `d1` off the line, is a tower's. */
export const towered = (u0: number, u1: number, d0: number, d1: number) => [...TOWERS, WELCOME].some(({ u, d }) => u0 < u[1] && u1 > u[0] && d0 < d[1] && d1 > d[0]);

/** What a wall's cube is: floors of windows between piers, some lit, by where it is. */
const wall = (along: number, y: number): MaterialId => {
    const row = Math.floor((y - FLOOR) / COARSE);
    const col = Math.floor(along / COARSE);
    if (row % 4 === 0) return Material.Stone;
    if (row % 4 === 1 || ((col % 4) + 4) % 4 > 1) return Material.Concrete;
    const lot = Math.abs(Math.sin(Math.floor(col / 4) * 12.9 + Math.floor(row / 4) * 7.7));
    return lot > 0.8 ? Material.Warm : lot > 0.7 ? Material.Cool : Material.Glass;
};

/** A hollow block with windows on all four sides and a roof. */
const mass = (put: Put, u: Range, y: Range, s: Range) => {
    const half = COARSE / 2;
    for (let h = y[0] + half; h < y[1]; h += COARSE) {
        for (let x = u[0] + half; x < u[1]; x += COARSE) for (const z of [s[0] + half, s[1] - half]) put(x, h, z, wall(x, h), COARSE);
        for (let z = s[0] + COARSE + half; z < s[1] - COARSE; z += COARSE) for (const x of [u[0] + half, u[1] - half]) put(x, h, z, wall(z, h), COARSE);
    }
    box(put, u, [y[1] - COARSE, y[1]], s, Material.Roof, COARSE);
};

/** A ledge standing `out` from all four sides at `y`. */
const ledge = (put: Put, u: Range, y: number, s: Range, out: number, material: MaterialId) =>
    box(put, [u[0] - out, u[1] + out], [y, y + COARSE], [s[0] - out, s[1] + out], material, COARSE, true);

/**
 * The back of one block of the city behind the street, at `u`, facing the way in: a wall of
 * windows with its sides turned back, ribs and ledges standing out of it, and a narrower head.
 */
export const outward = (blocks: Blocks, u: number, [s0, s1]: Range, top: number, seed: number) => {
    const put = putter(blocks, seed, top);
    const size = COARSE * 2;
    const neck = FLOOR + Math.round(((top - FLOOR) * 0.7) / size) * size;
    const face = (at: number, from: number, to: number, y0: number, y1: number) => {
        for (let y = y0 + size / 2; y < y1; y += size) for (let s = from + size / 2; s < to; s += size) put(at - size / 2, y, s, wall(s / 2, y / 2 + COARSE), size);
        for (const s of [from + size / 2, to - size / 2])
            for (let y = y0 + size / 2; y < y1; y += size) for (const d of [1, 2, 3]) put(at - size / 2 - d * size, y, s, wall(d * size, y / 2 + COARSE), size);
    };
    face(u, s0, s1, FLOOR, neck);
    face(u - size, s0 + size / 2, s1 - size / 2, neck, top);
    const middle = (s0 + s1) / 2;
    for (const s of [s0, middle - COARSE, s1 - size / 2]) box(put, [u, u + 3], [FLOOR, neck], [s, s + size / 2], Material.Trim, COARSE);
    for (let y = neck; y > FLOOR + 18; y -= 36) box(put, [u, u + 3], [y, y + COARSE], [s0, s1], y === neck ? Material.Cool : Material.Stone, COARSE);
};

/** A mast with crossbars and a light at its tip. */
const mast = (put: Put, u: number, s: number, from: number, high: number) => {
    box(put, [u, u + COARSE], [from, from + high], [s, s + COARSE], Material.Metal, COARSE);
    for (const at of [0.45, 0.75]) box(put, [u, u + COARSE], [from + high * at, from + high * at + COARSE], [s - COARSE * 2, s + COARSE * 3], Material.Metal, COARSE);
    put(u + COARSE / 2, from + high + COARSE / 2, s + COARSE / 2, Material.Neon, COARSE);
};

/** The block over the tunnel, and what stands out of it and on it. */
const house = (blocks: Blocks) => {
    const { back, face, half, top } = HOUSE;
    const put = putter(blocks, 0.62, top + 30);
    const [left, right]: Range = [RAIL.s - half, RAIL.s + half];
    mass(put, [back, face], [FLOOR, top], [left, right]);
    // ribs up its face and down the city's side of it
    for (let s = left; s <= right - COARSE; s += (half * 2 - COARSE) / 5) {
        const at = Math.round(s / COARSE) * COARSE;
        box(put, [face, face + 3], [FLOOR, top + 3], [at, at + COARSE], Material.Trim, COARSE);
    }
    for (const side of [left - 3, right]) for (const u of [back, back + 4.5, face - COARSE]) box(put, [u, u + COARSE], [FLOOR, top + 3], [side, side + 3], Material.Trim, COARSE);
    ledge(put, [back, face], BORE.high + 1.5, [left, right], 3, Material.Stone);
    ledge(put, [back, face], top - COARSE, [left, right], 3, Material.Stone);
    // the portal: two frames stepping out round the tunnel's mouth, the inner one lit
    for (const [out, wide, material] of [
        [7.5, 1.5, Material.Cool],
        [6, 4.5, Material.Metal]
    ] as const) {
        const inner = BORE.half + (material === Material.Cool ? 0 : 1.5);
        const high = BORE.high + (material === Material.Cool ? 0 : 1.5);
        for (const side of [-1, 1]) box(put, [face, face + out], [FLOOR, high + wide], [RAIL.s + side * inner, RAIL.s + side * (inner + wide)], material, COARSE);
        box(put, [face, face + out], [high, high + wide], [RAIL.s - inner, RAIL.s + inner], material, COARSE);
    }
    // an advert hung out over the mouth
    box(put, [face + 3, face + 4.5], [BORE.high + 7.5, top - 4.5], [RAIL.s - 9, RAIL.s + 9], Material.Billboard, COARSE);
    // two setbacks, and the mast
    const second: [Range, Range] = [
        [back + 1.5, face - 3],
        [RAIL.s - 15, RAIL.s + 15]
    ];
    mass(put, second[0], [top, top + 18], second[1]);
    ledge(put, second[0], top + 16.5, second[1], 1.5, Material.Trim);
    const third: [Range, Range] = [
        [back + 3, face - 6],
        [RAIL.s - 7.5, RAIL.s + 7.5]
    ];
    mass(put, third[0], [top + 18, top + 31.5], third[1]);
    ledge(put, third[0], top + 30, third[1], 1.5, Material.Cool);
    mast(put, back + 4.5, RAIL.s - 1.5, top + 31.5, 18);
};

/** One tower: a shaft with corner fins, a ledge now and then, a narrower head and a mast. */
const tower = (blocks: Blocks, { u, d, high }: (typeof TOWERS)[number], seed: number) => {
    const put = putter(blocks, seed, FLOOR + high);
    const s: Range = [RAIL.s + d[0], RAIL.s + d[1]];
    const neck = FLOOR + Math.round((high * 0.72) / COARSE) * COARSE;
    mass(put, u, [FLOOR, neck], s);
    for (const x of [u[0] - COARSE, u[1]]) for (const z of [s[0], s[1] - COARSE]) box(put, [x, x + COARSE], [FLOOR, neck + 3], [z, z + COARSE], Material.Trim, COARSE);
    for (let y = neck - 1.5; y > FLOOR + 12; y -= 18) ledge(put, u, y, s, COARSE, y === neck - 1.5 ? Material.Cool : Material.Stone);
    const head: [Range, Range] = [
        [u[0] + 3, u[1] - 3],
        [s[0] + 3, s[1] - 3]
    ];
    mass(put, head[0], [neck, FLOOR + high], head[1]);
    mast(put, head[0][0] + 1.5, head[1][0] + 1.5, FLOOR + high, 9);
};

/** The building over the tunnel's mouth, and the towers rising toward it. */
export const entrance = (blocks: Blocks) => {
    house(blocks);
    TOWERS.forEach((each, i) => tower(blocks, each, 0.07 + i * 0.1));
    tower(blocks, WELCOME, 0.43);
    // the billboard: a dark board standing out from the face on arms, a lamp at its foot to each part
    const put = putter(blocks, 0.43, FLOOR + WELCOME.high);
    const { board, jut, thick, arms } = WELCOME_FACE;
    const [front, back] = [WELCOME.u[1] + jut, WELCOME.u[1] + jut + thick];
    const [low, high] = [FLOOR + board.up[0], FLOOR + board.up[1]];
    box(put, [front, back], [low, high], [RAIL.s + board.d[0], RAIL.s + board.d[1]], Material.Trim, COARSE);
    // arms across the gap, a rail along its foot and head, so that it stands clear of the wall
    for (const d of arms) for (const y of [low, high - COARSE]) box(put, [WELCOME.u[1], front], [y, y + COARSE], [RAIL.s + d, RAIL.s + d + COARSE], Material.Trim, COARSE);
    // the lamps: a housing on a post, a lit bulb in it
    for (const [u, y, s] of welcomeLamps()) {
        box(put, [u - COARSE, u + COARSE], [y - COARSE, y + COARSE], [s - COARSE, s + COARSE], Material.Trim, COARSE);
        put(u, y + COARSE * 1.5, s, Material.Neon, COARSE);
    }
};
