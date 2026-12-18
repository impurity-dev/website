/**
 * The espresso bar, old Italian: a front of dark wood and brass under a green and cream awning,
 * open onto a small room with a marble counter, a brass lever machine and shelves of bottles,
 * and two marble tables out on the pavement. It takes its building's seed, so it meets the same
 * end when the city wakes. Pure: cubes on the street's grid.
 */
import { Material, type Blocks, type MaterialId } from '#lib/engine/voxels/town';
import { BUILDINGS } from './buildings';
import { box, CAFE, FINE, FLOOR, HALF, PAVED, putter, streetPoint, type Put } from '#lib/visit/street/layout';

const [S0, S1] = [CAFE.s, CAFE.s + CAFE.long];
/** `d` back from the street's wall line (negative: out over the pavement). */
const at = (d: number) => CAFE.side * (HALF + d);
const TOP = FLOOR + CAFE.high;
/** Where the machine stands on the counter, along the street. */
const MACHINE = { s0: S0 + 7.5, s1: S0 + 12 } as const;

/** Where its building lays nothing: its room, and the front of its ground floor. */
export const inCafe = (u: number, y: number, s: number): boolean => {
    const d = (u - at(0)) * CAFE.side;
    return s > S0 && s < S1 && y < TOP && d > -3 && d < CAFE.deep;
};

/** Steam off the machine: where it rises from, and the way it drifts, out toward the street. */
export const CAFE_STEAM = (() => {
    const s = (MACHINE.s0 + MACHINE.s1) / 2;
    // from over the cups under its group heads: any higher and the awning hides it
    const from = streetPoint(s, at(0.8), PAVED + 3.6);
    const out = streetPoint(s, at(0.4), 0);
    return {
        at: from,
        drift: [out[0] - from[0], out[2] - from[2]] as [number, number]
    };
})();

/** The tables out on the pavement, along the street, and how far out they stand. */
const TABLES = [S0 + 3, S0 + 14.25];
const TABLE_OUT = -1.5;

/** Steam off the cup left on each table. */
export const CUP_STEAM = TABLES.map((s) => ({
    at: streetPoint(s, at(TABLE_OUT), PAVED + 3.5),
    drift: [0.12, 0.08] as [number, number]
}));

/** The room: a floor of checked marble, panelled walls and ceiling, lamps hung over the counter. */
const room = (put: Put) => {
    const back = CAFE.deep;
    for (let d = FINE / 2; d < back; d += FINE)
        for (let s = S0 + FINE / 2; s < S1; s += FINE) {
            const check = (Math.floor(d / FINE) + Math.floor(s / FINE)) % 2;
            for (let y = FLOOR + FINE / 2; y < PAVED; y += FINE) put(at(d), y, s, check ? Material.Marble : Material.Wood);
            put(at(d), TOP - FINE / 2, s, Material.Wood);
        }
    box(put, [at(back - FINE), at(back)], [PAVED, TOP], [S0, S1], Material.Wood);
    for (const s of [S0, S1 - FINE]) box(put, [at(0), at(back)], [PAVED, TOP], [s, s + FINE], Material.Wood);
    for (let s = S0 + 2.25; s < S1 - 1; s += 3.75) {
        put(at(1.5), TOP - FINE * 1.5, s, Material.Brass);
        put(at(1.5), TOP - FINE * 2.5, s, Material.Amber);
    }
};

/** Behind the counter: a mirror, dark shelves (so the brass machine stands out), cups and bottles. */
const shelves = (put: Put) => {
    const wall = CAFE.deep - FINE * 1.5;
    for (let s = S0 + 2.25 + FINE / 2; s < S1 - 2.25; s += FINE) {
        const i = Math.floor(s / FINE);
        for (const y of [PAVED + 3.75, PAVED + 5.25]) put(at(wall), y, s, Material.Trim);
        const bottle: MaterialId = [Material.Amber, Material.Marble, Material.Canvas][i % 3];
        if (i % 2) put(at(wall), PAVED + 4.5, s, bottle);
        if (i % 3) put(at(wall), PAVED + 6, s, Material.Marble);
        put(at(CAFE.deep - FINE / 2), PAVED + 6.75, s, Material.Glass);
    }
};

/** The counter: panelled wood, a brass rail at its foot, a marble top. */
const counter = (put: Put) => {
    const [s0, s1] = [S0 + 2.25, S1 - 2.25];
    box(put, [at(1.5), at(2.25)], [PAVED, PAVED + 2.25], [s0, s1], Material.Wood);
    for (let s = s0; s < s1; s += FINE) {
        put(at(1.1), PAVED + 0.4, s + FINE / 2, Material.Brass);
        put(at(1.9), PAVED + 1.9, s + FINE / 2, Material.Brass);
    }
    box(put, [at(0.75), at(2.25)], [PAVED + 2.25, PAVED + 3], [s0, s1], Material.Marble);
};

/** The machine: a brass body on dark feet, two group heads, levers over them, a dome on top. */
const machine = (put: Put) => {
    const { s0, s1 } = MACHINE;
    const mid = (s0 + s1) / 2;
    for (const s of [s0, s1 - FINE]) put(at(1.9), PAVED + 3.4, s + FINE / 2, Material.Trim);
    box(put, [at(1.5), at(2.25)], [PAVED + 3.75, PAVED + 5.25], [s0, s1], Material.Brass);
    for (const s of [s0 + FINE / 2, s1 - FINE / 2]) {
        // a group head standing out from the front, its lever up
        put(at(1.1), PAVED + 4.1, s, Material.Metal);
        put(at(1.1), PAVED + 5.6, s, Material.Metal);
        put(at(1.1), PAVED + 6.4, s, Material.Wood);
    }
    box(put, [at(1.5), at(2.25)], [PAVED + 5.25, PAVED + 6], [s0 + FINE, s1 - FINE], Material.Brass);
    put(at(1.9), PAVED + 6.4, mid, Material.Brass);
    put(at(1.9), PAVED + 7.1, mid, Material.Amber);
};

/** The front: pilasters with lamps, a fascia lined in brass, and the striped awning. */
const front = (put: Put) => {
    const fascia = FLOOR + 8.25;
    for (const s of [S0, S1 - 1.5]) {
        box(put, [at(0), at(FINE)], [PAVED, fascia], [s, s + 1.5], Material.Wood);
        for (const y of [PAVED + FINE / 2, fascia - FINE / 2]) for (const ds of [FINE / 2, FINE * 1.5]) put(at(-FINE / 2), y, s + ds, Material.Brass);
        put(at(-FINE / 2), PAVED + 4.5, s + FINE, Material.Brass);
        put(at(-FINE / 2), PAVED + 5.25, s + FINE, Material.Amber);
    }
    box(put, [at(0), at(FINE)], [fascia, TOP], [S0, S1], Material.Wood);
    for (let s = S0 + FINE / 2; s < S1; s += FINE) {
        put(at(-FINE / 2), TOP - FINE / 2, s, Material.Brass);
        // the awning, short so the machine shows under it, its edge hung in scallops
        const stripe = Math.floor((s - S0) / 1.5) % 2 ? Material.Marble : Material.Canvas;
        for (let d = 1; d <= 2; d++) put(at(-d * FINE + FINE / 2), fascia + 0.4 - d * 0.35, s, stripe);
        if (Math.floor((s - S0) / FINE) % 2 === 0) put(at(-1.125), fascia - 0.75, s, stripe);
    }
};

/** A round marble table on a brass stem, and a chair drawn up to it from up the street. */
const table = (put: Put, s: number) => {
    const d = TABLE_OUT;
    for (let y = PAVED + FINE / 2; y < PAVED + 2.25; y += FINE) put(at(d), y, s, Material.Brass);
    for (const du of [-FINE, 0, FINE]) for (const ds of [-FINE, 0, FINE]) if (!du || !ds) put(at(d + du), PAVED + 2.6, s + ds, Material.Marble);
    // a cup left on it
    put(at(d), PAVED + 3.2, s, Material.Brass, FINE / 2);
    const chair = s - 2.25;
    for (let y = PAVED + FINE / 2; y < PAVED + 1.5; y += FINE) put(at(d), y, chair, Material.Trim);
    box(put, [at(d - 0.375), at(d + 0.375)], [PAVED + 1.5, PAVED + 2.25], [chair, chair + FINE], Material.Wood);
    for (let y = PAVED + 2.6; y < PAVED + 5; y += FINE) put(at(d), y, chair - FINE, Material.Wood);
};

export const cafe = (blocks: Blocks) => {
    const building = BUILDINGS.find((b) => b.side === CAFE.side && b.s0 <= S0 && b.s1 >= S1)!;
    const put = putter(blocks, building.seed, 12);
    // the machine and the shelves first, so they keep their slots against the room's walls
    machine(put);
    shelves(put);
    counter(put);
    front(put);
    room(put);
    for (const s of TABLES) table(put, s);
};
