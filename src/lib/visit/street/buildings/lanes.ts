/**
 * The two long alleys of the first walk (owner, 2026-12-21, 2026-12-22): where they are, how long, what is in
 * them, and the places the man stands. The first, on the right, is a long dark yard of bins and rats with one lamp
 * over a man leaning against its wall, smoking. The second, on the left, is much longer and far taller, a walkway of
 * shady doors, signs and lamp posts, a post's light coming on over him farther off than the one before.
 * The man himself is a jointed person (`folk/people.ts`), never cubes. Pure: cubes on the street's grid.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { Material } from '#lib/engine/voxels/town';
import { box, FINE, FLOOR, HALF, PAVED, type Put } from '#lib/visit/street/layout';
import type { Alley } from './side-alleys';

/** The first long alley: on the right, after the old four's stretch has begun. Nine wide, twenty high, seventy-two deep. */
export const FIRST_LANE: Alley = { s: 118.5, side: 1, tenant: 'figure', wide: 9, deep: 72, high: 20 };
/** The second: on the left, out in the empty stretch, far longer and taller, twelve wide. */
export const SECOND_LANE: Alley = { s: 216, side: -1, tenant: 'figure', wide: 12, deep: 132, high: 34 };

/** How far back from the street's wall the man leans in the first, and how high the lamp over him hangs. */
export const LEANER = { d: 44, lamp: FLOOR + 13 } as const;

/**
 * How far back from the street's wall each post of the second stands, the farthest first. The nearest is far
 * enough in that the street cannot touch it; the farthest is a long way off, and each is a little nearer than the last.
 */
export const POSTS = [118, 96, 76, 58, 42, 28] as const;
/** How high a post's lamp hangs: well over a person's head, and over a storey. */
const POST_HIGH = FLOOR + 26;

/** A point of an alley: `d` back from the street's wall, `along` it from its near side, `y` up. */
const at = (a: Alley, d: number, along: number, y: number): Vec3Tuple => [a.side * (HALF + d), y, a.s + along];

/** Where the lamp over the leaning man hangs, in `[u, y, s]`. */
export const leanerLamp = (): Vec3Tuple => at(FIRST_LANE, LEANER.d, FIRST_LANE.wide / 2, LEANER.lamp);

/** Where a post's bulb hangs, in `[u, y, s]`: out from its pole on the wall to the middle of the alley. */
export const postOf = (i: number): Vec3Tuple => at(SECOND_LANE, POSTS[i], SECOND_LANE.wide / 2, POST_HIGH);

/** Which wall the man leans on, and which way he faces: back to the wall nearest the street's start, face across the alley. */
export const LEANER_AT = (): { at: Vec3Tuple; faces: readonly [number, number] } => ({
    at: at(FIRST_LANE, LEANER.d, 1.9, PAVED),
    faces: [0, 1]
});

/** Where the man stands under post `i`, facing the street, in `[u, y, s]`. */
export const STANDS_UNDER = (i: number): { at: Vec3Tuple; faces: readonly [number, number] } => ({
    at: at(SECOND_LANE, POSTS[i], SECOND_LANE.wide / 2, PAVED),
    // the street is `side` the other way along `u`
    faces: [-SECOND_LANE.side, 0]
});

/** The bin by the first alley's near wall that a rat knocks over: how far back it stands (the dress leaves the place bare), and how long the rat runs to it (seconds). */
export const BIN = { d: 33, wall: 0 } as const;
export const KNOCK_AFTER = 2.1;

/** Where a rat scurries to and fro, in each: how far back, how far along, and which way it goes first (`-1`, `1`: along the alley). */
export const RATS: readonly { alley: Alley; d: number; along: number; nose: -1 | 1 }[] = [
    { alley: FIRST_LANE, d: 9, along: 1.9, nose: 1 },
    { alley: FIRST_LANE, d: 21.5, along: 7.1, nose: -1 },
    { alley: FIRST_LANE, d: 33, along: 2.3, nose: 1 },
    { alley: FIRST_LANE, d: 52, along: 6.4, nose: -1 },
    { alley: FIRST_LANE, d: 63, along: 2.2, nose: 1 },
    { alley: SECOND_LANE, d: 12, along: 9.5, nose: -1 },
    { alley: SECOND_LANE, d: 31, along: 2.4, nose: 1 },
    { alley: SECOND_LANE, d: 47, along: 10.2, nose: -1 },
    { alley: SECOND_LANE, d: 66, along: 2.0, nose: 1 },
    { alley: SECOND_LANE, d: 84, along: 9.8, nose: 1 },
    { alley: SECOND_LANE, d: 103, along: 2.6, nose: -1 },
    { alley: SECOND_LANE, d: 122, along: 9.4, nose: 1 }
];

/** How high the second's signs hang: up over the walkway, well over a head, so none stands in the way of seeing down it. */
export const SIGN_HIGH = FLOOR + 25;

/** The doors of the second's shady businesses: how far back, which wall (`1`: the far one), and what kind. */
export const BUSINESSES: readonly { d: number; wall: 0 | 1; kind: 'lit' | 'shut' | 'neon' }[] = [
    { d: 14, wall: 0, kind: 'lit' },
    { d: 24, wall: 1, kind: 'shut' },
    { d: 38, wall: 0, kind: 'neon' },
    { d: 52, wall: 1, kind: 'lit' },
    { d: 64, wall: 0, kind: 'shut' },
    { d: 80, wall: 1, kind: 'neon' },
    { d: 92, wall: 0, kind: 'lit' },
    { d: 106, wall: 1, kind: 'shut' },
    { d: 114, wall: 0, kind: 'neon' }
];

/** A bin by a wall, lid on. */
const bin = (put: Put, a: Alley, d: number, wall: 0 | 1) => {
    const [u0, u1] = [a.side * (HALF + d), a.side * (HALF + d + 1.5)];
    const along: [number, number] = wall ? [a.s + a.wide - 2.25, a.s + a.wide - 0.75] : [a.s + 0.75, a.s + 2.25];
    box(put, [u0, u1], [PAVED, PAVED + 2.25], along, Material.Metal);
    box(put, [u0, u1], [PAVED + 2.25, PAVED + 3], along, Material.Trim);
};

/** A stack of crates against a wall. */
const crates = (put: Put, a: Alley, d: number, wall: 0 | 1) => {
    const [u0, u1] = [a.side * (HALF + d), a.side * (HALF + d + 2.25)];
    const along: [number, number] = wall ? [a.s + a.wide - 2.25, a.s + a.wide - 0.75] : [a.s + 0.75, a.s + 2.25];
    box(put, [u0, u1], [PAVED, PAVED + 1.5], along, Material.Wood);
    box(put, [u0 + (u1 - u0) / 3, u1], [PAVED + 1.5, PAVED + 2.25], along, Material.Wood);
};

/** A shady business's door: a frame, a door that is lit, shut or under a neon strip, and an awning over it. */
const business = (put: Put, a: Alley, { d, wall, kind }: (typeof BUSINESSES)[number]) => {
    const [u0, u1] = [a.side * (HALF + d), a.side * (HALF + d + 3)];
    const [lo, hi] = [Math.min(u0, u1) - 0.75, Math.max(u0, u1) + 0.75];
    const door: [number, number] = wall ? [a.s + a.wide - 1.5, a.s + a.wide - 0.75] : [a.s + 0.75, a.s + 1.5];
    const awning: [number, number] = wall ? [a.s + a.wide - 3, a.s + a.wide - 0.75] : [a.s + 0.75, a.s + 3];
    // the door first, so it keeps its slots, then the frame round it
    box(put, [Math.min(u0, u1), Math.max(u0, u1)], [PAVED, PAVED + 6.75], door, kind === 'shut' ? Material.Metal : Material.Warm);
    box(put, [lo, hi], [PAVED, PAVED + 7.5], door, Material.Trim);
    box(put, [lo, hi], [PAVED + 7.5, PAVED + 8.25], awning, Material.Awning);
    if (kind === 'neon') box(put, [Math.min(u0, u1), Math.max(u0, u1)], [PAVED + 9, PAVED + 9.75], door, Material.Neon);
};

/** A lamp post against the wall, its arm out over the middle of the alley (the bulb is dark: the walk lights it). */
const post = (put: Put, a: Alley, d: number) => {
    const back = a.side * (HALF + d);
    for (let y = PAVED; y < POST_HIGH; y += FINE) put(back, y, a.s + FINE * 1.5, Material.Metal);
    for (let along = a.s + FINE * 1.5; along < a.s + a.wide / 2; along += FINE) put(back, POST_HIGH, along, Material.Metal);
    put(back, POST_HIGH - FINE, a.s + a.wide / 2, Material.Metal);
    put(back, POST_HIGH + FINE, a.s + FINE * 1.5, Material.Metal);
};

/** What the long ones have besides the shell and the pipes: bins, crates, rats, and in the second doors and posts. */
export const dress = (put: Put, a: Alley) => {
    for (let d = 6; d < a.deep - 6; d += a === FIRST_LANE ? 9 : 11) {
        const wall = (Math.round(d / 9) % 2) as 0 | 1;
        // (not under a post, nor where the first's man leans, nor the bin the rat knocks over: that one is its own mover, `folk/rats.ts`)
        if (a === FIRST_LANE && (Math.abs(d - LEANER.d) < 6 || d === BIN.d)) continue;
        if (a === SECOND_LANE && POSTS.some((p) => Math.abs(d - p) < 4)) continue;
        if (Math.round(d / 9) % 3 === 0) crates(put, a, d, wall);
        else bin(put, a, d, wall);
    }
    if (a === FIRST_LANE) {
        // the lamp over him: a pole, an arm, a bulb the walk lights
        const [u, y, s] = leanerLamp();
        for (let h = PAVED; h < y; h += FINE) put(u, h, a.s + FINE * 1.5, Material.Metal);
        for (let along = FINE * 1.5; along < a.wide / 2; along += FINE) put(u, y, a.s + along, Material.Metal);
        put(u, y - FINE, s, Material.Metal);
    }
    if (a === SECOND_LANE) {
        for (const d of POSTS) post(put, a, d);
        for (const b of BUSINESSES) business(put, a, b);
    }
};
