/**
 * The elevated line and its station: the line comes in on its viaduct, runs
 * into a tunnel through the blocks behind the street, and out across the street a storey up,
 * where the station bridges it (ON-CALL: a platform on the shut end's side, a canopy, ticket
 * gates, and stairs down the left-hand pavement to the street); then on into the tunnel on the
 * far side. Pure: cubes on the street's grid.
 */
import { Blocks, Material } from '#lib/engine/voxels/town';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { BORE, box, COARSE, FINE, FLOOR, HALF, LINE, PAVED, putter, RAIL } from '#lib/visit/street/layout';
import { LAMPS, TRAIN, TRAIN_DECK } from '#lib/visit/street/ways/train';
import { ARCHES } from '#lib/visit/street/town/quarter';
import { BEND } from '#lib/visit/street/ways/line';
import { entrance } from './entrance';

/** The platform: on the near side of the line, bridging the street, its top level with the train's floor. */
export const PLATFORM = {
    s0: RAIL.s - TRAIN.half - 6,
    s1: RAIL.s - TRAIN.half,
    top: TRAIN_DECK
} as const;

/** The stairs down to the street: against the left-hand wall, down toward the shut end. */
export const STAIRS = { u0: -HALF, u1: -HALF + 3.75, rise: 0.75, run: 1.125 } as const;

/** How many steps, and where the bottom one lands. */
export const STEPS = Math.ceil((PLATFORM.top - PAVED) / STAIRS.rise);
export const STAIRS_FOOT = PLATFORM.s0 - STEPS * STAIRS.run;

/** The ticket gates, on the platform before the stairs: units across it, a way between each. */
export const GATES = {
    s: PLATFORM.s0 + 2.25,
    /** How far each unit runs either side of `s`. */
    long: 0.75,
    units: [-HALF + 0.75, -HALF + 4.5, -HALF + 8.25]
} as const;

/** How high a gate stands over the platform. */
export const GATE_TOP = 2.25;

/**
 * The fence along the back of the platform: where across it runs from, how high its rows are
 * laid to, and where its top rail ends up once laid on the grid.
 */
export const FENCE = { s: PLATFORM.s0 + FINE / 2, u0: STAIRS.u1, high: 2.5, top: 2 } as const;

/** How far past the gates, toward the train, the platform is open to walk along. */
export const CONCOURSE = PLATFORM.s1 - 1.15;

/**
 * Where feet stand on the way down, in `[u, y, s]`: the platform (between the gates and the
 * train, where it is open to walk along), in the way through the gates nearest the stairs, the
 * top of the stairs, and their foot, a step out past the end of the handrail.
 */
const MIDDLE = (STAIRS.u0 + STAIRS.u1) / 2 + 0.375;
/** The middle of the way between two gates: across, by the units either side. */
export const between = (i: number) => (GATES.units[i] + GATES.units[i + 1]) / 2;
export const STATION_FEET: Record<'platform' | 'gates' | 'stairtop' | 'stairfoot', Vec3Tuple> = {
    platform: [between(1), PLATFORM.top + 0.35, CONCOURSE],
    gates: [between(0), PLATFORM.top + 0.35, GATES.s],
    stairtop: [MIDDLE, PLATFORM.top + 0.35, PLATFORM.s0 + 0.75],
    stairfoot: [MIDDLE, PAVED + 0.35, STAIRS_FOOT - 2.25]
};

/** Inside the line's tunnel through the buildings: nothing else may be laid there. */
export const inBore = (u: number, y: number, s: number) => Math.abs(s - RAIL.s) < BORE.half && y > BORE.low && y < BORE.high && Math.abs(u) > HALF - 2;

/**
 * The viaduct as far as the line runs straight: a deck, the rails on it, and posts for the wires
 * over it (past there it is the way in's, `approach.ts`).
 */
const line = (blocks: Blocks) => {
    const put = putter(blocks, 0.37, RAIL.y + 4);
    const [from, to] = [-LINE.behind - 20, BEND.from];
    box(put, [from, to], [RAIL.y - 1.5, RAIL.y + FINE], [RAIL.s - 4.5, RAIL.s + 4.5], Material.Concrete);
    for (const ds of [-2.25, 2.25]) box(put, [from, to], [RAIL.y + FINE, RAIL.y + 1.5], [RAIL.s + ds - 0.375, RAIL.s + ds + 0.375], Material.Metal);
    // out in the open: pillars down to the ground, and posts for the wires
    for (let u = LINE.tunnel + 6; u < to; u += 18) {
        box(put, [u - 1.5, u + 1.5], [FLOOR, RAIL.y - 1.5], [RAIL.s - 1.5, RAIL.s + 1.5], Material.Concrete, COARSE);
        box(put, [u, u + FINE], [RAIL.y, RAIL.y + TRAIN.high + 4], [RAIL.s + 5.25, RAIL.s + 6], Material.Metal);
        box(put, [u, u + FINE], [RAIL.y + TRAIN.high + 3.25, RAIL.y + TRAIN.high + 4], [RAIL.s - 1, RAIL.s + 6], Material.Metal);
    }
    // under the station: a girder across the street
    box(put, [-HALF, HALF], [RAIL.y - 3, RAIL.y - 1.5], [RAIL.s - 4.5, RAIL.s + 4.5], Material.Trim);
};

/** The tunnels: lined, dark, a lamp every few strides along each wall. */
const tunnels = (blocks: Blocks) => {
    const put = putter(blocks, 0.29, BORE.high);
    // on the left, out of the buildings' backs onto the arches over the quarter, and into the
    // city again past it
    // (on the left only as far as the street's wall: nothing of the tunnel stands on the platform)
    for (const [from, to] of [
        [HALF - 2, LINE.tunnel],
        [ARCHES.u1, -HALF],
        [-LINE.behind - 20, ARCHES.u0]
    ] as const) {
        for (let u = from + FINE / 2; u < to; u += FINE) {
            const lamp = Math.round(u / FINE) % LAMPS.lamps === 0;
            for (let y = BORE.low + FINE / 2; y < BORE.high; y += FINE)
                for (const s of [RAIL.s - BORE.half + FINE / 2, RAIL.s + BORE.half - FINE / 2])
                    put(u, y, s, lamp && Math.abs(y - (RAIL.y + 7)) < FINE ? Material.Cool : Material.Concrete);
            for (let s = RAIL.s - BORE.half + FINE / 2; s < RAIL.s + BORE.half; s += FINE) put(u, BORE.high - FINE / 2, s, Material.Concrete);
        }
    }
    // over the open-air end of the near tunnel, the building it runs into, so it is a tunnel
    blocks.keepOut = inBore;
    entrance(blocks);
    blocks.keepOut = undefined;
};

/** The station: the platform, its edge, its canopy and lights, the gates, the fence and the stairs. */
const station = (blocks: Blocks) => {
    const put = putter(blocks, 0.81, PLATFORM.top + 15);
    const { s0, s1, top } = PLATFORM;
    // the platform, the yellow line along its edge
    box(put, [-HALF, HALF], [top - 1.5, top], [s0, s1], Material.Stone);
    for (let u = -HALF + FINE / 2; u < HALF; u += FINE) put(u, top - FINE / 2, s1 - FINE * 1.5, Material.Paint);
    // a fence along its back, open where the stairs go down
    for (let u = FENCE.u0 + FINE / 2; u < HALF; u += FINE) for (let y = top + FINE / 2; y < top + FENCE.high; y += FINE) put(u, y, FENCE.s, Material.Metal, FINE / 2);
    // the canopy over the platform and the line, pillars, and its lights
    box(put, [-HALF, HALF], [top + 13.5, top + 14.25], [s0, RAIL.s + TRAIN.half + 1.5], Material.Metal);
    for (const u of [-HALF + 0.75, HALF - 0.75]) box(put, [u - 0.375, u + 0.375], [top, top + 13.5], [s0 + 0.75, s0 + 1.5], Material.Metal);
    for (let u = -HALF + 3; u < HALF - 2; u += 6) box(put, [u, u + 2.25], [top + 12.75, top + 13.5], [s0 + 2.25, s0 + 3], Material.Cool);
    // the ticket gates: low units with a lit top, a way between each
    for (const u of GATES.units) {
        box(put, [u - 0.375, u + 0.375], [top, top + GATE_TOP], [GATES.s - GATES.long, GATES.s + GATES.long], Material.Metal);
        put(u, top + 2.625, GATES.s - 0.75, Material.Screen);
    }
    // the stairs: treads down to the pavement, a stringer and a handrail on the street side
    const stair = putter(blocks, 0.54, top);
    for (let k = 0; k < STEPS; k++) {
        const y = top - (k + 1) * STAIRS.rise;
        const s = s0 - k * STAIRS.run;
        box(stair, [STAIRS.u0, STAIRS.u1], [Math.max(y, FLOOR), y + STAIRS.rise], [s - STAIRS.run, s], Material.Stone);
        for (let ds = 0; ds < STAIRS.run; ds += FINE / 2) stair(STAIRS.u1 + FINE / 4, y + 3, s - ds, Material.Metal, FINE / 2);
    }
};

/** Everything of the line and its station. */
export const railway = (blocks: Blocks) => {
    station(blocks);
    line(blocks);
    tunnels(blocks);
};
