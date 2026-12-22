/**
 * The side alleys: dead ends cut into the buildings of the long stretch, two either side, roofed
 * and closed at the back. One has no light at all: something in it opens its eyes now and then,
 * and when the city wakes it reaches out of there as you run past. The others have a failing
 * lamp, pipes, bins, a vent and someone or something of their own. Pure: cubes on the street's
 * grid.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { tendril } from '#lib/engine/voxels/lattice/lattice';
import { Material, SIGHTING, type Blocks } from '#lib/engine/voxels/town';
import { Alley as EnvironmentAlley, at } from '#lib/environment';
import { BUILDINGS } from './buildings';
import { box, COARSE, FINE, FLOOR, HALF, PAVED, putter, streetPoint, type Put } from '#lib/visit/street/layout';

/** Who or what waits in one. */
type Tenant = 'watching' | 'cat' | 'hound' | 'door' | 'figure';

export type Alley = {
    /** Where its mouth begins along the street, and which side it is on. */
    s: number;
    side: 1 | -1;
    tenant: Tenant;
    /** How wide, how deep back from the street's wall, and how high. */
    wide: number;
    deep: number;
    high: number;
};

const alley = (s: number, side: 1 | -1, tenant: Tenant, wide = 6, deep = 18, high = 15): Alley => ({
    s,
    side,
    tenant,
    wide,
    deep,
    high
});

/** The one with no light: wider, deeper and taller than the rest (short of the city behind). */
export const DARK = alley(108, -1, 'watching', 9, 21, 18);

/**
 * The two on the first walk (owner, 2026-12-21), after the espresso bar and among the old four, which
 * stay where they were: a figure with yellow eyes is barely seen in each (`visit/street/folk/walk.ts`).
 */
export const FIRST_LANE = alley(94.5, 1, 'figure');
export const SECOND_LANE = alley(121.5, 1, 'figure');

/** The old four first, so their places in this list (the crowd's errands) hold. */
export const ALLEYS: readonly Alley[] = [DARK, alley(133.5, 1, 'door'), alley(162, -1, 'hound'), alley(186, 1, 'cat'), FIRST_LANE, SECOND_LANE];

/** How far either side of the dark one's mouth its building's front is kept unlit. */
const SHADOW = 4.5;

/** A point of an alley, `d` back from the street's wall and `along` it from its near side. */
const inAlleyAt = (a: Alley, d: number, along: number, y: number): Vec3Tuple => [a.side * (HALF + d), y, a.s + along];

/** Where its lamp hangs, in `[u, y, s]`. */
export const lampOf = (a: Alley) => inAlleyAt(a, 7.5, a.wide / 2, FLOOR + 9);

/** Where its vent breathes, in the world, and the way the steam drifts: out toward the street. */
export const ventOf = (a: Alley) => {
    const [u, y, s] = inAlleyAt(a, 12, 1.5, PAVED + 0.5);
    const from = streetPoint(s, u, y);
    const out = streetPoint(s, a.side * (HALF + 8), y);
    return { at: from, drift: [out[0] - from[0], out[2] - from[2]] as [number, number] };
};

/**
 * Where the buildings lay nothing: an alley, the awnings and tubes over its mouth, and those
 * either side of the dark one.
 */
export const inAlley = (u: number, y: number, s: number): boolean =>
    ALLEYS.some((a) => {
        const d = u * a.side - HALF;
        if (y >= FLOOR + a.high || d <= -3 || d >= a.deep) return false;
        const margin = a === DARK && d < 0 ? SHADOW : 0;
        return s > a.s - margin && s < a.s + a.wide + margin;
    });

/**
 * The dark front round the unlit alley's mouth, laid before the buildings so that no window of
 * theirs shows there.
 */
export const shadow = (blocks: Blocks) => {
    const building = BUILDINGS.find((b) => b.side === DARK.side && b.s1 > DARK.s)!;
    const put = putter(blocks, building.seed, FLOOR + DARK.high);
    for (let s = DARK.s - SHADOW + FINE / 2; s < DARK.s + DARK.wide + SHADOW; s += FINE) {
        if (s > DARK.s && s < DARK.s + DARK.wide) continue;
        for (let y = FLOOR + FINE / 2; y < FLOOR + DARK.high; y += FINE) put(DARK.side * (HALF + FINE / 2), y, s, Material.Trim);
    }
};

/** How far into the dark one its walls can still be made out. */
const SEEN = 3;

/** Floor, walls, ceiling and the far end: dark, patched with brick, a frame round the mouth. */
const shell = (put: Put, a: Alley) => {
    const room = new EnvironmentAlley({ side: a.side, wide: a.wide, deep: a.deep, high: a.high, paved: PAVED, unlit: a === DARK, seen: SEEN });
    room.place(at([a.side * HALF, FLOOR, a.s]));
    room.emit(put);
};

/** What any alley has: pipes, a failing lamp, bins, a grating. The dark one has only a bin, tipped. */
const fittings = (put: Put, a: Alley) => {
    const at = (d: number) => a.side * (HALF + d);
    const [s0, s1] = [a.s, a.s + a.wide];
    if (a === DARK) {
        box(put, [at(1), at(3.25)], [PAVED, PAVED + 1.5], [s0 + 0.75, s0 + 2.25], Material.Metal);
        return;
    }
    for (let d = 1; d < a.deep - 1; d += FINE) {
        put(at(d), FLOOR + 11, s1 - FINE * 1.5, Material.Metal);
        put(at(d), FLOOR + a.high - FINE * 1.5, s0 + 1.9, Material.Metal);
    }
    for (let y = PAVED; y < FLOOR + 11; y += FINE) put(at(10), y, s1 - FINE * 1.5, Material.Metal);
    const [u, y, s] = lampOf(a);
    put(u, y + FINE, s, Material.Metal);
    // (the first walk's two have no bulb in view: their light is the walk's, and the alley is dark without it)
    put(u, y, s, a.tenant === 'figure' ? Material.Metal : Material.Screen);
    // two bins by the near wall, lids on
    for (const d of [3, 5.25]) {
        box(put, [at(d), at(d + 1.5)], [PAVED, PAVED + 2.25], [s0 + 0.75, s0 + 2.25], Material.Metal);
        box(put, [at(d), at(d + 1.5)], [PAVED + 2.25, PAVED + 3], [s0 + 0.75, s0 + 2.25], Material.Trim);
    }
    for (let ds = 0.75; ds < 2.25; ds += FINE) put(at(12), PAVED - FINE / 2, s0 + ds, Material.Metal);
};

/**
 * The pairs of eyes in the dark: how far back, how far along, how high, and how big. Each blinks
 * alone. The biggest is far back and high up: whatever has it is not small.
 */
export const EYES_IN_THE_DARK: readonly [d: number, along: number, y: number, size: number][] = [
    [16.5, 3, 12, 1.5],
    [8, 1.5, 6, 0.75],
    [11, 6, 3, 0.75],
    [13.5, 5.25, 8.25, 0.75],
    [18, 6, 15.75, 0.75],
    [19.5, 1.5, 5.25, 0.75],
    [10, 3.75, 15, 0.75]
];

/** How near its mouth you hear it, along the street, and how long before it is heard again. */
export const LURK = { within: 30, again: 9 } as const;

/** Whether what is in the dark one makes itself heard, `s` along the street, `since` the last. */
export const lurks = (s: number, since: number) => since >= LURK.again && Math.abs(s - (DARK.s + DARK.wide / 2)) < LURK.within;

/** How big its eyes are, and how far apart (`ds`) and high they sit in its head. */
const FIGURE_EYE = { size: FINE / 2, apart: 0.75 } as const;

/**
 * A figure standing in an alley, `d` back from the street's wall, of cubes that take no light with
 * two yellow eyes in its head, its group's `seed` the part of `sighting` that shows it (the walk
 * does: `walk.ts`). Tall and narrow, never named.
 */
const figure = (blocks: Blocks, a: Alley, d: number, seed: number) => {
    const u = (back: number) => a.side * (HALF + back);
    const mid = a.s + a.wide / 2;
    const row = (r: number) => PAVED + (r + 0.5) * FINE;
    const cube = (back: number, r: number, ds: number) => blocks.add(u(back), row(r), mid + ds, FINE, Material.Shade, seed, 0);
    // legs, then a long body and arms hanging, a narrow head
    for (const ds of [-FINE * 0.75, FINE * 0.75]) for (let r = 0; r < 4; r++) cube(d, r, ds);
    for (let r = 4; r < 8; r++) for (const ds of [-FINE * 1.5, -FINE * 0.5, FINE * 0.5, FINE * 1.5]) cube(d, r, ds);
    for (const ds of [-FINE * 2.25, FINE * 2.25]) for (let r = 3; r < 8; r++) cube(d, r, ds);
    for (let r = 8; r < 10; r++) for (const ds of [-FINE * 0.5, FINE * 0.5]) cube(d, r, ds);
    // the eyes, a little toward the street of its face
    for (const ds of [-FIGURE_EYE.apart / 2, FIGURE_EYE.apart / 2]) blocks.add(u(d - FINE * 0.55), row(9) - FINE * 0.1, mid + ds, FIGURE_EYE.size, Material.WatchEyes, seed, 0);
};

/** Where its figure stands (`d` back), by group: the first alley's, the second's at the back, and nearer. */
export const FIGURES = [
    { alley: FIRST_LANE, seed: SIGHTING.first, d: 13.5 },
    { alley: SECOND_LANE, seed: SIGHTING.far, d: 15.75 },
    { alley: SECOND_LANE, seed: SIGHTING.near, d: 9.75 }
] as const;

/** Its own: eyes in the dark, a cat's, a robot hound waiting, or a back door with a light on. */
const tenant = (blocks: Blocks, put: Put, a: Alley) => {
    const at = (d: number) => a.side * (HALF + d);
    const s = a.s + a.wide / 2 + 0.75;
    const small = FINE / 2;
    if (a.tenant === 'watching')
        EYES_IN_THE_DARK.forEach(([d, along, y, size], i) => {
            for (const ds of [0, size * 2]) blocks.add(at(d), FLOOR + y, a.s + along + ds, size, Material.Watching, (0.13 + i * 0.29) % 1, 0);
        });
    if (a.tenant === 'cat') {
        box(put, [at(6), at(7.5)], [PAVED + 3, PAVED + 3.75], [a.s + 0.75, a.s + 2.25], Material.Trim, small);
        box(put, [at(6), at(6.75)], [PAVED + 3.75, PAVED + 4.5], [a.s + 1.5, a.s + 2.25], Material.Trim, small);
        for (const ds of [1.5, 1.875]) put(at(5.9), PAVED + 4.1, a.s + ds, Material.Gold, small);
        box(put, [at(5.25), at(8.25)], [PAVED, PAVED + 3], [a.s + 0.75, a.s + 3], Material.Concrete);
    }
    if (a.tenant === 'hound') {
        box(put, [at(11), at(13)], [PAVED, PAVED + 1.5], [s - 0.75, s + 0.75], Material.Metal, small);
        box(put, [at(10.5), at(11.6)], [PAVED + 1.5, PAVED + 2.6], [s - 0.4, s + 0.75], Material.Metal, small);
        for (const ds of [-0.2, 0.4]) put(at(10.3), PAVED + 2.2, s + ds, Material.TailLight, small);
    }
    if (a.tenant === 'figure') for (const f of FIGURES) if (f.alley === a) figure(blocks, a, f.d, f.seed);
    if (a.tenant === 'door') {
        const back = a.deep - FINE * 1.5;
        box(put, [at(back), at(back + FINE)], [PAVED, PAVED + 7.5], [s - 2.25, s + 0.75], Material.Warm);
    }
};

export const alleys = (blocks: Blocks) => {
    for (const a of ALLEYS) {
        const building = BUILDINGS.find((b) => b.side === a.side && b.s1 > a.s)!;
        const put = putter(blocks, building.seed, FLOOR + a.high);
        // what stands in it first, so it keeps its slots against the walls and floor
        tenant(blocks, put, a);
        fittings(put, a);
        shell(put, a);
    }
};

/**
 * What is in the dark one, once the world has turned: out of the far end and right across the
 * street, over your head as you run, grown root first like a tentacle (`Material.Gloom`; calm,
 * never drawn).
 */
export const reaching = (blocks: Blocks) => {
    const at = (d: number) => DARK.side * (HALF + d);
    const mid = DARK.s + DARK.wide / 2;
    // from how far along and high in the mouth, to how far past the wall, along and up
    const arms: [along: number, y: number, out: number, drift: number, high: number][] = [
        [-3, 6, 26, -10, 14],
        [0, 12, 30, 2, 17],
        [3, 8, 24, 12, 13],
        [-1.5, 15, 18, -4, 24],
        [1.5, 4, 6, 7, 3],
        [0.75, 10, 28, 20, 15],
        [-3.5, 13, 29, -22, 19],
        [2.5, 16, 31, -14, 26],
        [3.5, 14, 22, 28, 20],
        [-2, 3, 8, -9, 2]
    ];
    arms.forEach(([along, y, out, drift, high], i) => {
        const cells = tendril({
            from: [at(DARK.deep - 3), FLOOR + y, mid + along],
            to: [at(-out), FLOOR + high, mid + drift],
            sag: i % 2 ? 4 : -3,
            thickness: 1.7,
            seed: 0.19 + i * 0.13
        });
        for (const c of cells) blocks.add(c.at[0], c.at[1], c.at[2], COARSE, Material.Gloom, 0.19 + i * 0.13, c.along);
    });
};
