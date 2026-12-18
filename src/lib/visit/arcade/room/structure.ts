/**
 * The arcade's architecture, so that the room is not one box (owner, 2026-12-14): vault ribs
 * arching across the ceiling, round columns ringed in neon, half-round bays in the left wall, a
 * halo hung over the middle, and an upstairs we can't go up to: a gallery over the back wall, a
 * lounge lit behind it, and a spiral stair chained off at its foot. All inside the room's own
 * rectangle, so the street's carve and the measures stay as they are. Pure: cubes out.
 */
import { Blocks, Material } from '#lib/engine/voxels/town';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { box, FINE, putter, type Put } from '#lib/visit/arcade/build';
import { HALL, ROOM } from './room';

/** A neon cube's seed for each of the theme's hues (the shader picks the tube by `fract(seed * 5.3)`). */
export const TUBE = {
    cyan: 0.1 / 5.3,
    pink: 0.35 / 5.3,
    violet: 0.6 / 5.3,
    amber: 0.9 / 5.3
} as const;

/** The gallery: a floor over the back wall's two sides (the opening to the hall is between them). */
export const GALLERY = {
    /** Its floor's underside and top. */
    low: 9,
    top: 9.75,
    /** From the wall at the hall's edge, out into the room. */
    from: HALL.z - 4,
    /** The two sides' reach along the wall. */
    sides: [
        [ROOM.left, -8],
        [8, ROOM.right]
    ] as const
} as const;

/** The spiral stair up to the gallery: where its post stands, how far out it reaches, and its steps. */
export const SPIRAL = {
    at: [-21.2, 50.6] as readonly [number, number],
    inner: 0.6,
    outer: 2,
    /** Steps, each a quarter of a half-turn on from the last: 12 and the gallery's floor. */
    steps: 12,
    turn: Math.PI / 4,
    /** The way the first step points (toward the room). */
    start: -Math.PI / 2
} as const;

/** The vault's ribs: along the room, where they stand, and how they rise from the walls. */
export const VAULT = { at: [7, 21, 35, 49], spring: 10.2, rise: 2.5 } as const;

/** The round columns: where each stands (the room's measures) and its radius. */
export const COLUMNS: readonly { at: readonly [number, number]; radius: number }[] = [
    { at: [-8.5, 13], radius: 1.2 },
    { at: [8.5, 13], radius: 1.2 },
    { at: [-17.5, 37], radius: 1.2 },
    { at: [14, 37], radius: 1.2 }
];

/** The halo hung over the middle of the room: where and how wide. */
export const HALO = { at: [0, 36] as readonly [number, number], y: 11.8, radius: 6.5 } as const;

/** The half-round bays in the left wall (their z), and their radius. */
export const BAYS = { z: [8, 15], radius: 1.6 } as const;

/** The people on the gallery, who can be seen but not reached. */
export const GALLERY_PEOPLE: readonly Vec3Tuple[] = [
    [-16, GALLERY.top, HALL.z - 1.8],
    [14, GALLERY.top, HALL.z - 1.8]
];

/** Every cell of a disc (centre and radius) on the grid: where a round thing's cubes stand. */
export const discCells = ([cx, cz]: readonly [number, number], radius: number, inner = 0): [number, number][] => {
    const out: [number, number][] = [];
    for (let x = cx - radius; x <= cx + radius; x += FINE)
        for (let z = cz - radius; z <= cz + radius; z += FINE) {
            const [gx, gz] = [Math.round(x / FINE) * FINE + FINE / 2, Math.round(z / FINE) * FINE + FINE / 2];
            const r = Math.hypot(gx - cx, gz - cz);
            if (r <= radius && r >= inner && !out.some(([a, b]) => a === gx && b === gz)) out.push([gx, gz]);
        }
    return out;
};

/** The height of a vault rib over `x`: springing from the walls, rising to the middle. */
export const ribAt = (x: number) => VAULT.spring + VAULT.rise * Math.sqrt(Math.max(0, 1 - (x / ROOM.right) ** 2));

const vault = (blocks: Blocks) => {
    const put = putter(blocks, 0.61);
    const tube = putter(blocks, TUBE.cyan);
    for (const z of VAULT.at)
        for (let x = ROOM.left + FINE / 2; x < ROOM.right; x += FINE) {
            const y = Math.round(ribAt(x) / FINE) * FINE;
            put(x, y, z, Material.Metal);
            put(x, y - FINE, z, Material.Trim);
            // a cyan tube along the rib's underside, every other cube
            if (Math.round(x / FINE) % 2 === 0) tube(x, y - FINE * 1.8, z, Material.Neon, FINE / 2);
        }
};

const columns = (blocks: Blocks) => {
    const put = putter(blocks, 0.43);
    const ring = putter(blocks, TUBE.violet);
    for (const { at, radius } of COLUMNS) {
        for (const [x, z] of discCells(at, radius)) for (let y = FINE / 2; y < ROOM.ceiling; y += FINE) put(x, y, z, Math.round(y / FINE) % 6 ? Material.Concrete : Material.Trim);
        // rings of neon near the foot and the head, a flared cap, a plinth
        for (const y of [1.9, 8.6]) for (const [x, z] of discCells(at, radius + FINE, radius)) ring(x, y, z, Material.Neon, FINE / 2);
        for (const [x, z] of discCells(at, radius + FINE)) {
            put(x, FINE / 2, z, Material.Trim);
            put(x, 9.9, z, Material.Metal);
        }
    }
};

/** Half-round bays on the left wall: pilasters that make the wall a scallop. */
const bays = (blocks: Blocks) => {
    const put = putter(blocks, 0.29);
    const ring = putter(blocks, TUBE.pink);
    for (const z of BAYS.z) {
        for (const [x, cz] of discCells([ROOM.left, z], BAYS.radius))
            if (x > ROOM.left + FINE / 2 + 0.01) for (let y = FINE / 2; y < 8.6; y += FINE) put(x, y, cz, y < 1 || y > 7.6 ? Material.Metal : Material.Trim);
        for (const [x, cz] of discCells([ROOM.left, z], BAYS.radius + FINE, BAYS.radius)) if (x > ROOM.left + FINE) ring(x, 8.9, cz, Material.Neon, FINE / 2);
    }
};

/** A ring hung high over the middle, on four rods from the ceiling. */
const halo = (blocks: Blocks) => {
    const put = putter(blocks, 0.77);
    const tube = putter(blocks, TUBE.pink);
    for (const [x, z] of discCells(HALO.at, HALO.radius, HALO.radius - FINE)) {
        put(x, HALO.y, z, Material.Metal);
        tube(x, HALO.y - FINE * 0.8, z, Material.Neon, FINE / 2);
    }
    for (const turn of [0, 1, 2, 3]) {
        const [x, z] = [HALO.at[0] + Math.cos((turn * Math.PI) / 2) * (HALO.radius - FINE / 2), HALO.at[1] + Math.sin((turn * Math.PI) / 2) * (HALO.radius - FINE / 2)];
        for (let y = HALO.y + FINE; y < ROOM.ceiling; y += FINE) put(x, y, z, Material.Metal, FINE / 3);
    }
};

/** One side of the gallery: floor, fascia, balusters, rail, and a lounge's lit windows on the wall behind. */
const side = (blocks: Blocks, put: Put, [from, to]: readonly [number, number]) => {
    const { low, top, from: z0 } = GALLERY;
    const edge = z0;
    box(put, [from, to], [low, top - FINE], [z0, HALL.z], Material.Metal);
    box(put, [from, to], [top - FINE, top], [z0, HALL.z], Material.Trim);
    // the fascia, lit along its lower edge
    const lit = putter(blocks, TUBE.amber);
    for (let x = from + FINE / 2; x < to; x += FINE) lit(x, low - FINE / 2, edge, Material.Neon, FINE / 2);
    // balusters and a rail (the glass is a pane, `panes.ts`)
    for (let x = from + FINE / 2; x < to; x += 2) box(put, [x, x + 0.2], [top, top + 1.3], [edge, edge + 0.2], Material.Metal);
    box(put, [from, to], [top + 1.3, top + 1.45], [edge, edge + 0.3], Material.Trim);
    // the lounge behind: a frame and warm lit windows in the wall
    const window = putter(blocks, 0.52);
    for (let x = from + 2; x < to - 2; x += 4) {
        box(put, [x - 0.2, x + 2.4], [top + 0.8, top + 3.2], [HALL.z - 0.4, HALL.z - 0.3], Material.Trim);
        for (let y = top + 1.1; y < top + 2.9; y += FINE) for (let wx = x + 0.1; wx < x + 2.2; wx += FINE) window(wx, y, HALL.z - 0.2, Material.Warm, FINE / 2);
    }
};

/** The spiral: a post, and a step to a sector, climbing, chained at the foot. */
const spiral = (blocks: Blocks, put: Put) => {
    const [cx, cz] = SPIRAL.at;
    const { inner, outer, steps, turn, start } = SPIRAL;
    for (const [x, z] of discCells(SPIRAL.at, inner)) for (let y = FINE / 2; y < GALLERY.top; y += FINE) put(x, y, z, Material.Metal);
    for (const [x, z] of discCells(SPIRAL.at, outer, inner)) {
        const phi = Math.atan2(z - cz, x - cx);
        for (let k = 0; k <= steps; k++) {
            const centre = start + k * turn;
            const d = Math.abs(Math.atan2(Math.sin(phi - centre), Math.cos(phi - centre)));
            // the sector's half-width: a step is an eighth of a turn
            if (d > turn / 2) continue;
            if (z >= GALLERY.from) continue;
            put(x, (k + 0.5) * FINE, z, k % 2 ? Material.Metal : Material.Trim);
        }
    }
    // the chain across the foot: two posts and a hanging amber rope, and a sign's worth of warning
    const rope = putter(blocks, TUBE.amber);
    const footZ = cz - outer - FINE;
    for (const x of [cx - outer, cx + outer]) box(put, [x - 0.2, x + 0.2], [0, 3], [footZ, footZ + 0.4], Material.Metal);
    for (let x = cx - outer + 0.4; x < cx + outer - 0.3; x += FINE) rope(x, 2.4 - 0.5 * (1 - ((x - cx) / outer) ** 2), footZ + 0.2, Material.Neon, FINE / 3);
};

export const structure = (blocks: Blocks) => {
    vault(blocks);
    columns(blocks);
    bays(blocks);
    halo(blocks);
    const put = putter(blocks, 0.67);
    for (const s of GALLERY.sides) side(blocks, put, s);
    spiral(blocks, put);
};
