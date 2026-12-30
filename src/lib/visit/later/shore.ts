/**
 * The causeway: a deck of stone just over the sea, from the buoy past the three wrecks to the
 * harbour, out beyond the city that closes the street in. Out here you only ever stand and walk
 * on it: going from one place to another is walking along it (`CAUSEWAY`, a way like the
 * street's), never drifting over water. Pure.
 */
import { CELL, Cells, Kind, snap, type Cell } from '#lib/engine/voxels/lattice/lattice';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { Way } from '#lib/engine/cameras/way';
import { Layout } from '#lib/kit/waypoints';

/** The height of the feet over the sea (the city's own ground), and of the eyes over the feet. */
export const FEET = 5.6;
export const EYES = 6.4;
/** Where the city's harbour plaza is: the causeway ends there (a test keeps it so). */
export const HARBOUR: Vec3Tuple = [-624, FEET, -8];

export const SHORE_IDS = ['buoy', 'hull', 'pylon', 'wheel', 'harbour'] as const;
export type ShoreId = (typeof SHORE_IDS)[number];

/** The places along it, in order: where the feet stand at each. */
export const SHORE: Record<ShoreId, Vec3Tuple> = {
    buoy: [-1045, FEET, 205],
    hull: [-975, FEET, 160],
    pylon: [-925, FEET, 95],
    wheel: [-865, FEET, 35],
    harbour: HARBOUR
};

/** Walking it, buoy to harbour. */
// eslint-disable-next-line no-restricted-syntax -- pure data built once from a table, not a service
export const CAUSEWAY = new Way({ ids: SHORE_IDS, feet: SHORE });
export const SHORE_LENGTH = CAUSEWAY.length;

/**
 * The causeway as waypoints (`kit/waypoints`): the visitor walks it from place to place, a way
 * between each neighbour. Move a place in `SHORE` and the walk follows.
 */
// eslint-disable-next-line no-restricted-syntax -- pure data built once from a table, not a service
export const SHORE_LAYOUT = new Layout({
    table: {
        waypoints: Object.fromEntries(
            SHORE_IDS.map((id, i) => {
                const [at, next] = [SHORE[id], SHORE[SHORE_IDS[Math.min(i + 1, SHORE_IDS.length - 1)]]];
                // looking on along the way, out to sea at its end
                const look: Vec3Tuple = i === SHORE_IDS.length - 1 ? [2 * at[0] - SHORE.wheel[0], at[1], 2 * at[2] - SHORE.wheel[2]] : next;
                return [id, { at, look }];
            })
        ) as Record<ShoreId, { at: Vec3Tuple; look: Vec3Tuple }>,
        ways: SHORE_IDS.slice(1).map((to, i) => ({ from: SHORE_IDS[i], to }))
    }
});

/**
 * Whether a point is in the room a walker needs on the causeway: near enough its middle line,
 * from the feet to over the eyes (nothing out on the water may stand there).
 */
export const inShoreWay = ([x, y, z]: Vec3Tuple, half = 1.8): boolean => {
    if (y < FEET + 0.3 || y > FEET + EYES + 1.5) return false;
    return SHORE_IDS.slice(1).some((id, i) => {
        const [a, b] = [SHORE[SHORE_IDS[i]], SHORE[id]];
        const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t) < half;
    });
};

/** How wide the causeway is, in cells either side of its middle. */
const HALF = 2;
/** How wide a landing is where the causeway stops at a place. */
const PAD = 6;

/**
 * The causeway as cells: a deck just under the feet, lit along both edges, widening into a pad at
 * each place. It runs from the landing and stops short of the harbour, whose own rock takes over.
 */
export const shoreCells = (): Cell[] => {
    const cells = new Cells();
    const top = FEET - 1.1;
    const end = SHORE_LENGTH - 30;
    for (let s = 0; s <= end; s += CELL * 0.6) {
        const { at, heading } = CAUSEWAY.pointOn(s);
        const [nx, nz] = [-heading[1], heading[0]];
        for (let w = -HALF; w <= HALF; w++) {
            const edge = Math.abs(w) === HALF;
            cells.add(at[0] + nx * w * CELL, top, at[2] + nz * w * CELL, s / SHORE_LENGTH, 0.95, edge ? Kind.Road : Kind.Rib);
        }
    }
    for (const id of SHORE_IDS.slice(0, -1)) {
        const [x, , z] = SHORE[id];
        const reach = Math.ceil(PAD / CELL);
        for (let i = -reach; i <= reach; i++)
            for (let j = -reach; j <= reach; j++) {
                const r = Math.hypot(i, j) * CELL;
                if (r > PAD) continue;
                cells.add(snap(x) + i * CELL, top, snap(z) + j * CELL, 0.5, 0.95, r > PAD - CELL ? Kind.Road : Kind.Rib);
            }
    }
    return cells.out;
};
