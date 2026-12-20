/**
 * The quarter behind the street's left-hand row (TUTORIAL 16.2, legs 3 and 4), reached only in
 * the chase: three ways through the row's ground floors (a covered passage, a back passage, a
 * narrow alley); a covered shopping street, a shotengai, with shops either side under a glass
 * roof; the line coming out of its tunnel onto arches across the quarter, a little bar in every
 * other arch; a steel stair up the backs of the buildings to the tunnel's mouth; a service door
 * with a scanner; and tall city all round, so the eye never gets out. Pure: cubes on the
 * street's grid.
 */
import { rng } from '#lib/core/data/rng';
import { Blocks, Material, type MaterialId } from '#lib/engine/voxels/town';
import { AXIS, box, COARSE, FINE, FLOOR, HALF, putter, RAIL, STREET_FEET, WIDER, streetPoint, type Put } from '#lib/visit/street/layout';

/** Where the quarter lies: `u` across (left of the street), `s` along. */
export const QUARTER = { u0: -92 - WIDER, u1: -24 - WIDER, s0: 6, s1: 80 } as const;

/** The ways through the left-hand row's ground floors, from the street to the quarter: along `s`, and how high. */
export const PASSAGES: readonly { s0: number; s1: number; name: string }[] = [
    { s0: 47, s1: 51, name: 'passage' },
    { s0: 55.5, s1: 58.5, name: 'alley' },
    { s0: 62.5, s1: 67, name: 'shotengai' }
];
/** How high, how far back the row's buildings are kept out, and where their lining ends: short of the lane behind. */
const PASSAGE = { high: FLOOR + 9.75, back: -31.5 - WIDER, lined: -29.25 - WIDER } as const;

/** Inside one of the ways through the row: nothing of its buildings may be laid there. */
export const inPassage = (u: number, y: number, s: number) => u < -HALF + 0.2 && u > PASSAGE.back && y < PASSAGE.high && PASSAGES.some((p) => s > p.s0 && s < p.s1);

/** The covered shopping street: between its rows of shops, under its roof. */
export const SHOTENGAI = {
    u0: -48 - WIDER,
    u1: -36 - WIDER,
    s0: 40,
    s1: 76,
    roof: FLOOR + 12
} as const;

/** The shopping street's roof, as the rain knows it (in the world). */
export const shotengaiRoof = () => {
    const { u0, u1, s0, s1, roof } = SHOTENGAI;
    const [x, , z] = streetPoint((s0 + s1) / 2, (u0 + u1) / 2, 0);
    return {
        at: [x, z] as [number, number],
        axis: AXIS,
        along: (s1 - s0) / 2,
        across: (u1 - u0) / 2,
        top: roof + 2
    };
};

/**
 * Inside the left-hand row, where the chase runs through its buildings: the ways through its
 * ground floors, and those through it to the platform.
 */
export const ROW = { u0: PASSAGE.back, u1: -HALF, s0: 20, s1: 68, high: 50 } as const;

export const inRow = (u: number, s: number) => u > ROW.u0 && u < ROW.u1 && s > ROW.s0 && s < ROW.s1;

/** The row, as the rain knows it (in the world). */
export const rowRoof = () => {
    const { u0, u1, s0, s1, high } = ROW;
    const [x, , z] = streetPoint((s0 + s1) / 2, (u0 + u1) / 2, 0);
    return {
        at: [x, z] as [number, number],
        axis: AXIS,
        along: (s1 - s0) / 2,
        across: (u1 - u0) / 2,
        top: FLOOR + high
    };
};

/** The arches the line runs on across the quarter: piers this far apart, and how wide either side of the line. */
export const ARCHES = { u0: QUARTER.u0, u1: -24.75 - WIDER, every: 11.25, half: 4.5 } as const;

/** The ground: paving, the shotengai's in stone, the lanes in asphalt. */
const ground = (blocks: Blocks) => {
    const put = putter(blocks, 0.12, FLOOR + 1);
    for (let u = QUARTER.u0 + COARSE / 2; u < QUARTER.u1; u += COARSE)
        for (let s = QUARTER.s0 + COARSE / 2; s < QUARTER.s1; s += COARSE) {
            const covered = u > SHOTENGAI.u0 && u < SHOTENGAI.u1 && s > SHOTENGAI.s0 && s < SHOTENGAI.s1;
            put(u, FLOOR, s, covered ? Material.Stone : Material.Asphalt, COARSE);
        }
};

/**
 * A block of city: solid, its faces toward the quarter (`faces`, `[u, s]` directions) drawn with
 * storeys of windows, some lit, and a roof.
 */
const tower = (blocks: Blocks, seed: number, [u0, u1]: [number, number], [s0, s1]: [number, number], storeys: number, faces: readonly [number, number][]) => {
    const top = FLOOR + storeys * 9;
    const put = putter(blocks, seed, top);
    const lit = (col: number, row: number) => {
        const h = Math.sin(seed * 9301 + col * 49.3 + Math.floor(row / 6) * 13.1) * 43758.5;
        const r = h - Math.floor(h);
        return r < 0.22 ? Material.Warm : r < 0.3 ? Material.Cool : Material.Glass;
    };
    for (let y = FLOOR + COARSE / 2, row = 0; y < top; y += COARSE, row++) {
        const floor = row % 6;
        const material = (col: number) => (floor >= 2 && floor <= 4 && col % 2 === 1 ? lit(col, row) : floor === 0 ? Material.Stone : Material.Concrete);
        for (const [fu, fs] of faces) {
            let col = 0;
            if (fu) {
                const u = fu > 0 ? u1 - COARSE / 2 : u0 + COARSE / 2;
                for (let s = s0 + COARSE / 2; s < s1; s += COARSE, col++) put(u, y, s, material(col), COARSE);
            } else {
                const s = fs > 0 ? s1 - COARSE / 2 : s0 + COARSE / 2;
                for (let u = u0 + COARSE / 2; u < u1; u += COARSE, col++) put(u, y, s, material(col), COARSE);
            }
        }
    }
    box(put, [u0, u1], [top - COARSE, top], [s0, s1], Material.Roof, COARSE, true);
};

/** How far the city's wall stands back from the quarter's edge: room for the wide fire escape in the canyon. */
const WALL_BACK = 2.4;

/** The city closing the quarter in: a wall of it to the far side, the line boring through it. */
const walls = (blocks: Blocks) => {
    const random = rng(31);
    for (let s = QUARTER.s0 - 6; s < QUARTER.s1 + 6;) {
        const wide = 15 + Math.floor(random() * 4) * 3;
        tower(blocks, random(), [QUARTER.u0 - 20 - WALL_BACK, QUARTER.u0 - WALL_BACK], [s, s + wide], 14 + Math.floor(random() * 12), [[1, 0]]);
        s += wide;
    }
};

/** The ways through the row: lined, lamps in the ceiling, a frame round each mouth. */
const passages = (blocks: Blocks) => {
    const put = putter(blocks, 0.66, PASSAGE.high);
    for (const { s0, s1 } of PASSAGES) {
        for (let u = PASSAGE.lined + FINE / 2; u < -HALF; u += FINE) {
            for (let y = FLOOR + FINE / 2; y < PASSAGE.high; y += FINE) for (const s of [s0 + FINE / 2, s1 - FINE / 2]) put(u, y, s, Material.Concrete);
            const lamp = Math.round(u / FINE) % 6 === 0;
            for (let s = s0 + FINE * 1.5; s < s1 - FINE; s += FINE) {
                put(u, PASSAGE.high - FINE / 2, s, lamp ? Material.Cool : Material.Concrete);
                put(u, FLOOR + FINE / 2, s, Material.Stone);
            }
        }
        // the mouth, on the street: a frame of trim
        for (let y = FLOOR; y < PASSAGE.high + FINE; y += FINE) for (const s of [s0 - FINE / 2, s1 + FINE / 2]) put(-HALF - FINE / 2, y + FINE / 2, s, Material.Trim);
        for (let s = s0; s < s1; s += FINE) put(-HALF - FINE / 2, PASSAGE.high + FINE / 2, s + FINE / 2, Material.Trim);
    }
    // over the alley's mouth, a dome camera looking straight down it
    const alley = PASSAGES[1];
    put(-HALF - FINE * 1.5, PASSAGE.high - FINE, (alley.s0 + alley.s1) / 2, Material.Metal);
    put(-HALF - FINE * 1.5, PASSAGE.high - FINE * 2, (alley.s0 + alley.s1) / 2, Material.Screen);
};

/** A shop of the shotengai: two storeys, its front lit or shuttered, a sign band, rooms over it. */
const shop = (put: Put, random: () => number, face: number, back: number, [s0, s1]: [number, number]) => {
    const top = FLOOR + 2 * 9.75;
    const dir = Math.sign(back - face);
    const [u0, u1] = face < back ? [face, back] : [back, face];
    box(put, [u0, u1], [FLOOR, top], [s0, s1], Material.Concrete, COARSE, true);
    const front = face - (dir * FINE) / 2;
    const shutter = random() < 0.3;
    const tone = random();
    for (let s = s0 + FINE / 2; s < s1; s += FINE)
        for (let y = FLOOR + FINE / 2; y < top; y += FINE) {
            const ground = y < FLOOR + 7.5;
            const band = y > FLOOR + 7.5 && y < FLOOR + 9;
            const window = y > FLOOR + 11 && y < FLOOR + 16 && Math.floor((s - s0) / 1.5) % 2 === 1;
            const pier = s - s0 < 1 || s1 - s < 1;
            let m: MaterialId = Material.Concrete;
            if (ground && !pier) m = shutter ? (Math.round(y / FINE) % 2 ? Material.Trim : Material.Awning) : Material.Warm;
            if (band) m = tone < 0.5 ? Material.Neon : Material.Paint;
            if (window) m = tone < 0.4 ? Material.Warm : Material.Glass;
            put(front, y, s, m);
        }
    // a lantern by the door
    put(front - dir * FINE, FLOOR + 6.5, s0 + 1.5, Material.Lantern);
};

/** The covered shopping street: a row of shops either side, a glass roof on ribs, lanterns and banners. */
const shotengai = (blocks: Blocks) => {
    const random = rng(53);
    const { u0, u1, s0, s1, roof } = SHOTENGAI;
    const put = putter(blocks, 0.58, roof + 3);
    // the gaps: the shotengai's way in from the passage, the alley across it
    const eastGaps = [PASSAGES[1], PASSAGES[2]].map((p) => [p.s0 - 1, p.s1 + 1] as const);
    const westGaps = [[47.5, 52.5]] as const;
    const free = (s: number, gaps: readonly (readonly [number, number])[]) => gaps.every(([a, b]) => s + 6 <= a || s >= b);
    for (let s = s0; s < s1 - 1; s += 6) {
        if (free(s, westGaps)) shop(put, random, u0, u0 - 8, [s, s + 6]);
        if (free(s, eastGaps)) shop(put, random, u1, u1 + 4.5, [s, s + 6]);
    }
    // the roof: glass, gently pitched, a rib of metal every few strides; under it, a banner and a lantern
    for (let s = s0 + FINE / 2; s < s1; s += FINE) {
        const rib = Math.round(s / FINE) % 6 === 0;
        for (let u = u0 + FINE / 2; u < u1; u += FINE) {
            const y = roof + (6 - Math.abs(u - (u0 + u1) / 2)) * 0.25;
            put(u, y, s, rib ? Material.Metal : Material.Glass);
        }
        if (Math.round(s / FINE) % 12 === 6) {
            const mid = (u0 + u1) / 2;
            put(mid, roof - 2, s, Material.Lantern);
            for (let y = roof - 1; y > roof - 4; y -= FINE) put(mid + 3, y, s, Material.Awning);
        }
    }
};

/** The arches the line runs on, a little bar lit in every other one, a curtain over its door. */
const arches = (blocks: Blocks) => {
    const put = putter(blocks, 0.71, RAIL.y);
    const [sA, sB] = [RAIL.s - ARCHES.half, RAIL.s + ARCHES.half];
    const deck = RAIL.y - 1.5;
    const spring = FLOOR + 6;
    const piers: number[] = [];
    for (let u = ARCHES.u1 - 5.25; u > ARCHES.u0; u -= ARCHES.every) piers.push(u);
    for (const p of piers) box(put, [p - 1.125, p + 1.125], [FLOOR, deck], [sA, sB], Material.Concrete, COARSE, true);
    piers.forEach((p, i) => {
        const next = piers[i + 1] ?? ARCHES.u0;
        const [a, b] = [next + 1.125, p - 1.125];
        const [mid, half] = [(a + b) / 2, (b - a) / 2];
        // the spandrels over each arch, on both faces
        for (let u = a + FINE / 2; u < b; u += FINE) {
            const crown = spring + Math.sqrt(Math.max(0, half * half - (u - mid) ** 2));
            for (let y = crown; y < deck; y += FINE) for (const s of [sA + FINE / 2, sB - FINE / 2]) put(u, y + FINE / 2, s, Material.Concrete);
        }
        if (i % 2) return;
        // a bar: its lit back wall, a counter, a lantern, a curtain hung in its doorway
        for (let u = a + FINE / 2; u < b; u += FINE) for (let y = FLOOR + FINE / 2; y < spring + half - 1; y += FINE) put(u, y, sA + FINE * 1.5, Material.Warm);
        box(put, [a + 1, b - 1], [FLOOR, FLOOR + 3], [RAIL.s - 1, RAIL.s], Material.Trim);
        put(mid, spring + half - 2, RAIL.s + 1.5, Material.Lantern);
        for (let u = a + 1.5; u < b - 1.5; u += FINE) for (let y = spring + half - 3.5; y < spring + half - 0.5; y += FINE) put(u, y, sB - FINE / 2, Material.Awning);
    });
};

/**
 * The steel stair up the backs of the buildings on the near side of the line, to a landing at
 * the level of the platform (`GANTRY`), where a door in the back of the building leads through to
 * it. Each tread is laid under the line the feet climb, never over it.
 */
export const GANTRY = { foot: [-43 - WIDER, 20.6], top: [-27 - WIDER, 20.6] } as const;
const gantry = (blocks: Blocks) => {
    const put = putter(blocks, 0.48, RAIL.y + 4);
    const lift = RAIL.y + 2.6 - STREET_FEET;
    const { foot: from, top: to } = GANTRY;
    const steps = Math.ceil(lift / 0.75);
    for (let k = 0; k < steps; k++) {
        const t = k / steps;
        const [u, s] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
        for (const ds of [-0.75, 0, 0.75]) put(u, STREET_FEET + t * lift - 0.35 - FINE / 2, s + ds, Material.Metal, FINE);
    }
    // the landing, at the top, against the building's back
    for (let u = to[0]; u < to[0] + 2.5; u += FINE) for (let ds = -0.75; ds <= 2.5; ds += FINE) put(u, STREET_FEET + lift - 0.35 - FINE / 2, to[1] + ds, Material.Metal, FINE);
};

/**
 * A girder from the arches, fallen across the way from the gantry's landing into the buildings:
 * across it at `u`, high enough to slide under, not to run under.
 */
export const GIRDER = { u: -19.5 - WIDER, s0: 20.2, s1: 25, under: 4 } as const;
const girder = (blocks: Blocks) => {
    const feet = RAIL.y + 2.6;
    const put = putter(blocks, 0.44, feet + GIRDER.under + 2);
    const low = feet + GIRDER.under;
    for (let s = GIRDER.s0; s < GIRDER.s1; s += FINE / 2) {
        // it lies a little askew, one end higher
        const rise = ((s - GIRDER.s0) / (GIRDER.s1 - GIRDER.s0)) * 0.6;
        for (const dy of [0, FINE / 2, FINE]) put(GIRDER.u, low + rise + dy + FINE / 4, s, Material.Metal, FINE / 2);
        put(GIRDER.u - FINE / 2, low + rise + FINE / 4, s, Material.Metal, FINE / 2);
        put(GIRDER.u + FINE / 2, low + rise + FINE + FINE / 4, s, Material.Metal, FINE / 2);
    }
};

/** The service door at the back of the buildings, under the line, and the scanner beside it: tall enough to run through. */
const serviceDoor = (blocks: Blocks) => {
    const high = 9;
    const put = putter(blocks, 0.52, FLOOR + high + 1);
    const [u, s] = [-27.75 - WIDER - FINE / 2, 39];
    for (let y = FLOOR; y < FLOOR + high; y += FINE) {
        put(u, y + FINE / 2, s - 1.5, Material.Trim);
        put(u, y + FINE / 2, s + 1.5, Material.Trim);
    }
    for (let ds = -0.75; ds <= 0.75; ds += FINE) put(u, FLOOR + high + FINE / 2, s + ds, Material.Trim);
    put(u - FINE, FLOOR + 4.5, s + 2.6, Material.Screen);
};

/** All of the quarter. Its ground goes last, so whatever stands on it keeps its place. */
export const quarter = (blocks: Blocks) => {
    passages(blocks);
    shotengai(blocks);
    arches(blocks);
    gantry(blocks);
    girder(blocks);
    serviceDoor(blocks);
    walls(blocks);
    ground(blocks);
};
