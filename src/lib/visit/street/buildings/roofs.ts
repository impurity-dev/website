/**
 * The low roofs of the quarter's west side (legs 4 to 6 of the chase): a cluster of three small
 * buildings on what was open ground between the shotengai and the city's wall. You come round
 * to the canyon between the wall and the tallest of them, climb it (its fire escape, or its
 * drainpipe), and come out on its roof facing back across the quarter: the shotengai's glass
 * roof, the alleys, the arches, all below. Then down across the gap to the next roof, over to the
 * third, along the arches, and out to its edge as the train comes out over them. Pure: cubes on
 * the street's grid; where the ways go is `chase.ts`.
 */
import { Blocks, Material } from '#lib/engine/voxels/town';
import { box, COARSE, FINE, FLOOR, putter, STREET_FEET, WIDER } from '#lib/visit/street/layout';

/** How high a storey of these is. */
export const STOREY = 9.75;

/**
 * How much wider the alley is than it was (owner, 2026-12-21): the climbed building and the next
 * stand this much further south (a whole number of the cubes' grid, `FINE / 2`, so everything shifted keeps the cubes it lined up with),
 * so the canyon between them and the third is at least 8 across.
 */
export const SPREAD = 5.25;

/** A building of the cluster: across (`u`), along (`s`), how many storeys. */
export type Building = { u0: number; u1: number; s0: number; s1: number; storeys: number };

/** Where the roof of a building is, and the lift of the feet standing on it. */
const topOf = (b: Building) => FLOOR + b.storeys * STOREY;
export const onRoof = (b: Building) => topOf(b) + 0.35 - STREET_FEET;

/**
 * The three: the tallest, climbed, against the wall (`climbed`); the next, a storey lower, across
 * a gap toward the quarter (`next`); the third, along the arches (`edge`).
 */
export const ROOFS = {
    climbed: { u0: -88.5 - WIDER, u1: -78.5 - WIDER, s0: 46 + SPREAD, s1: 64 + SPREAD, storeys: 4 },
    next: { u0: -75.5 - WIDER, u1: -62 - WIDER, s0: 48 + SPREAD, s1: 60 + SPREAD, storeys: 3 },
    edge: { u0: -92 - WIDER, u1: -65.5 - WIDER, s0: 36.5, s1: 42.5, storeys: 3 }
} as const satisfies Record<string, Building>;

/** The shed against the third's east end, its roof a step down to the ground. */
export const SHED = {
    u0: -65.5 - WIDER,
    u1: -61.5 - WIDER,
    s0: 36.5,
    s1: 39.5,
    high: STOREY
} as const;

/**
 * The fire escape on the climbed one's face to the wall (`face`, `out` the way off it): landings
 * at each storey, from `s0` to `s1`, and the flights between them side by side, the inner lane
 * against the wall and the outer beyond it, so no flight runs over another.
 */
const FLIGHT = 2.4;
export const ESCAPE = {
    face: ROOFS.climbed.u0,
    out: -1,
    deep: FLIGHT * 2,
    s0: 48.5 + SPREAD,
    s1: 59.5 + SPREAD
} as const;
export const LANES = {
    inner: ESCAPE.face - FLIGHT * 0.6,
    outer: ESCAPE.face - FLIGHT * 1.4
} as const;

/**
 * The ladder from the ground to the first landing (plan 07): in the outer lane, its rungs across the lane (along `u`) at `s`, just short
 * of the landing's near end, and you `stand` back from them, on the side you come from; the flights go over the inner lane, and
 * the second not until it is higher than your head.
 */
export const LADDER = { u: LANES.outer, s: ESCAPE.s1 - 3 - 0.45, wide: 0.75, stand: -1 } as const;

/** The drainpipe, at the climbed one's corner by the canyon's mouth. */
export const PIPE = { u: ROOFS.climbed.u0 - FINE / 2, s: ROOFS.climbed.s0 - FINE / 2 } as const;

/** The air-conditioning unit on the climbed one's roof, vaulted on the way to the gap. */
export const UNIT = { u0: -83 - WIDER, u1: -80.5 - WIDER, s0: 50 + SPREAD, s1: 52.5 + SPREAD, high: 3 } as const;

/** The mast on the climbed one's roof, and the cable from it down over the next to the third's east end. */
export const CABLE = {
    from: [-86.5 - WIDER, 68.25, topOf(ROOFS.climbed) + 8] as const,
    to: [-68 - WIDER, 39.2, topOf(ROOFS.edge) + 10] as const
};

/** The hatch in the third's roof (a face scanner beside it), and the stair inside down to its east door. */
export const HATCH = { u0: -89.5 - WIDER, u1: -87 - WIDER, s0: 38.5, s1: 41 } as const;
const DOOR = { u: ROOFS.edge.u1, s0: 39.75, s1: 42 } as const;

/** How high a shell of coarse cubes reaches without passing `top` (the rest is laid fine). */
const shellTop = (top: number) => FLOOR + Math.floor((top - FINE - FLOOR) / COARSE) * COARSE;

const inside = (u: number, s: number, x: { u0: number; u1: number; s0: number; s1: number }) => u > x.u0 && u < x.u1 && s > x.s0 && s < x.s1;

/** A building: a shell, windows on its faces, some lit, a low curb round its roof. */
const building = (blocks: Blocks, b: Building, seed: number, holes: (u: number, y: number, s: number) => boolean) => {
    const top = topOf(b);
    const put = putter(blocks, seed, top);
    const shell = putter(blocks, seed, top);
    // the shell, left open where a way goes through it
    box(
        (u, y, s, m, size) => {
            if (!holes(u, y, s)) shell(u, y, s, m, size);
        },
        [b.u0, b.u1],
        [FLOOR, shellTop(top)],
        [b.s0, b.s1],
        Material.Concrete,
        COARSE,
        true
    );
    // windows, a skin on the faces: three in four dark, the rest lit warm or cold
    const lit = (k: number) => {
        const h = Math.sin(seed * 7919 + k * 31.7) * 43758.5;
        const r = h - Math.floor(h);
        return r < 0.18 ? Material.Warm : r < 0.25 ? Material.Cool : Material.Glass;
    };
    for (let floor = 0; floor < b.storeys; floor++) {
        const [y0, y1] = [FLOOR + floor * STOREY + 3, FLOOR + floor * STOREY + 7.5];
        for (let y = y0 + FINE / 2; y < y1; y += FINE) {
            let k = floor * 97;
            for (let s = b.s0 + 2; s < b.s1 - 2; s += 3, k++) {
                put(b.u0 - FINE / 2, y, s, lit(k));
                put(b.u1 + FINE / 2, y, s, lit(k + 50));
            }
            for (let u = b.u0 + 2; u < b.u1 - 2; u += 3, k++) {
                put(u, y, b.s0 - FINE / 2, lit(k + 20));
                put(u, y, b.s1 + FINE / 2, lit(k + 70));
            }
        }
    }
    // the roof, and its curb: one cube high, so a foot goes over it
    box(
        (u, y, s, m, size) => {
            if (!holes(u, y, s)) put(u, y, s, m, size);
        },
        [b.u0, b.u1],
        [shellTop(top), top],
        [b.s0, b.s1],
        Material.Roof,
        FINE,
        true
    );
    for (let u = b.u0 + FINE / 2; u < b.u1; u += FINE)
        for (const s of [b.s0 + FINE / 2, b.s1 - FINE / 2]) if (!holes(u, top + FINE / 2, s)) put(u, top + FINE / 2, s, Material.Trim);
    for (let s = b.s0 + FINE / 2; s < b.s1; s += FINE)
        for (const u of [b.u0 + FINE / 2, b.u1 - FINE / 2]) if (!holes(u, top + FINE / 2, s)) put(u, top + FINE / 2, s, Material.Trim);
};

/** The fire escape: a landing at each storey, at alternate ends, a ladder up to the first and a flight of stairs between each after, the last to the roof. */
const escape = (blocks: Blocks) => {
    const { climbed } = ROOFS;
    const put = putter(blocks, 0.37, topOf(climbed));
    const { face, out, deep, s0, s1 } = ESCAPE;
    // `d` out from the wall
    const at = (d: number) => face + out * d;
    const steel = (u: number, y: number, s: number) => put(u, y, s, Material.Metal, FINE / 2);
    for (let floor = 1; floor < climbed.storeys; floor++) {
        const y = FLOOR + floor * STOREY - FINE / 4;
        // odd landings at the far end, even ones at the near
        const [a, b] = floor % 2 ? [s1 - 3, s1] : [s0, s0 + 3];
        for (let d = FINE / 4; d < deep; d += FINE / 2) for (let s = a + FINE / 4; s < b; s += FINE / 2) steel(at(d), y, s);
        // a rail along its outside
        for (let s = a + FINE / 4; s < b; s += FINE / 2) steel(at(deep - FINE / 4), y + 2.5, s);
    }
    // the ladder, from the ground to the first landing, up its near end in the outer lane
    const top1 = FLOOR + STOREY;
    for (let y = FLOOR + 0.4; y < top1 - 0.2; y += 0.75) for (let u = LADDER.u - LADDER.wide; u <= LADDER.u + LADDER.wide; u += FINE / 2) steel(u, y, LADDER.s);
    for (let y = FLOOR; y < top1; y += FINE / 2) for (const side of [-1, 1]) steel(LADDER.u + side * LADDER.wide, y, LADDER.s);
    // the stairs: from each landing up to the next (the last to the roof), a tread every so often,
    // up the inner lane, then the outer, then the inner
    for (let floor = 1; floor < climbed.storeys; floor++) {
        // (the last stops a step short of the roof: the edge is vaulted)
        const [ya, yb] = [FLOOR + floor * STOREY, FLOOR + (floor + 1) * STOREY - (floor === climbed.storeys - 1 ? 1 : 0)];
        const [sa, sb] = floor % 2 ? [s1 - 3, s0 + 3] : [s0 + 3, s1 - 3];
        const [da, db] = floor % 2 ? [0, FLIGHT] : [FLIGHT, deep - FINE / 2];
        const steps = Math.ceil((yb - ya) / 0.75);
        for (let k = 0; k < steps; k++) {
            const t = k / steps;
            const s = sa + (sb - sa) * t;
            for (let d = da + FINE / 4; d < db; d += FINE / 2) steel(at(d), ya + t * (yb - ya) - FINE / 4, s);
        }
    }
};

/** The drainpipe, the floor to the roof, a bracket every storey. */
const pipe = (blocks: Blocks) => {
    const put = putter(blocks, 0.41, topOf(ROOFS.climbed));
    for (let y = FLOOR + FINE / 4; y < topOf(ROOFS.climbed) + FINE; y += FINE / 2) put(PIPE.u, y, PIPE.s, Material.Metal, FINE / 2);
};

/** On the roofs: the unit vaulted, a water tank, the mast and its cable, the hatch and its scanner. */
const furniture = (blocks: Blocks) => {
    const a = topOf(ROOFS.climbed);
    const put = putter(blocks, 0.29, a + 8);
    box(put, [UNIT.u0, UNIT.u1], [a, a + UNIT.high], [UNIT.s0, UNIT.s1], Material.Metal, FINE);
    put((UNIT.u0 + UNIT.u1) / 2, a + UNIT.high + FINE / 2, (UNIT.s0 + UNIT.s1) / 2, Material.Cool);
    // a water tank on the next, on legs, out of the way
    const b = topOf(ROOFS.next);
    const [tu, ts] = [ROOFS.next.u1 - 3, ROOFS.next.s1 - 4];
    box(put, [tu - 1.5, tu + 1.5], [b + 2, b + 6.5], [ts - 1.5, ts + 1.5], Material.Metal, FINE, true);
    // the mast, and the cable down from it, a cube every so often along it
    const [fu, fs, fy] = CABLE.from;
    for (let y = a; y < fy; y += FINE) put(fu, y + FINE / 2, fs, Material.Metal);
    put(fu, fy + FINE / 2, fs, Material.Lantern);
    const [tu2, ts2, ty] = CABLE.to;
    for (let y = topOf(ROOFS.edge); y < ty; y += FINE) put(tu2, y + FINE / 2, ts2, Material.Metal);
    const long = Math.hypot(tu2 - fu, ts2 - fs, ty - fy);
    for (let d = 0; d < long; d += 0.6) {
        const t = d / long;
        // it sags a little in the middle
        const sag = 1.5 * Math.sin(Math.PI * t);
        put(fu + (tu2 - fu) * t, fy + (ty - fy) * t - sag, fs + (ts2 - fs) * t, Material.Trim, FINE / 2);
    }
    // the hatch's frame, and the face scanner by it
    const c = topOf(ROOFS.edge);
    for (let u = HATCH.u0; u < HATCH.u1; u += FINE) {
        put(u + FINE / 2, c + FINE / 2, HATCH.s0 - FINE / 2, Material.Metal);
        put(u + FINE / 2, c + FINE / 2, HATCH.s1 + FINE / 2, Material.Metal);
    }
    put(HATCH.u1 + FINE, c + 2.25, HATCH.s0 - FINE / 2, Material.Screen);
};

/** Inside the third: the stair from the hatch down to its east door. */
const stair = (blocks: Blocks) => {
    const put = putter(blocks, 0.33, topOf(ROOFS.edge));
    const [u0, u1] = [HATCH.u1 - 1, ROOFS.edge.u1 - 3];
    const [y0, y1] = [topOf(ROOFS.edge) - STOREY * 0.9, FLOOR];
    const steps = Math.ceil((y0 - y1) / 0.75);
    for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        for (let s = HATCH.s0; s < HATCH.s1 + 1; s += FINE) put(u0 + (u1 - u0) * t, y0 + (y1 - y0) * t - FINE / 2, s + FINE / 2, Material.Stone);
    }
    // a lamp over the door
    put(ROOFS.edge.u1 + FINE / 2, FLOOR + 8, (DOOR.s0 + DOOR.s1) / 2, Material.Cool);
};

/** The shed: a low box, a metal roof. */
const shed = (blocks: Blocks) => {
    const put = putter(blocks, 0.61, FLOOR + SHED.high);
    const top = FLOOR + SHED.high;
    box(put, [SHED.u0, SHED.u1], [FLOOR, shellTop(top)], [SHED.s0, SHED.s1], Material.Concrete, COARSE, true);
    box(put, [SHED.u0, SHED.u1], [shellTop(top), top], [SHED.s0, SHED.s1], Material.Metal, FINE);
};

/** Where the ways go through the third: its hatch, the stair's well under it, its east door. */
const throughC = (u: number, y: number, s: number) => {
    const top = topOf(ROOFS.edge);
    if (y > top - COARSE - FINE && inside(u, s, { ...HATCH, u0: HATCH.u0 - 0.1, u1: HATCH.u1 + 0.1 })) return true;
    return Math.abs(u - ROOFS.edge.u1) < COARSE && s > DOOR.s0 - 0.5 && s < DOOR.s1 + 0.5 && y < FLOOR + 9;
};

/** All of the roofs. */
export const roofs = (blocks: Blocks) => {
    building(blocks, ROOFS.climbed, 0.17, () => false);
    building(blocks, ROOFS.next, 0.23, () => false);
    building(blocks, ROOFS.edge, 0.31, throughC);
    escape(blocks);
    pipe(blocks);
    furniture(blocks);
    stair(blocks);
    shed(blocks);
};
