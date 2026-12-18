/**
 * The one voxel language: every structure is made of cells on the sea's lattice, all the same
 * size. A structure is a set of cells with a smooth `along` (0 at its root, 1 at its far end),
 * a `seed` shared by the whole structure and a `kind`. Nothing here is noisy: the look of
 * life comes from the skin's shader moving the cells as one smooth field.
 *
 * Pure: shapes in, cells out. `packCells` makes the thin-instance matrices.
 */
import type { Vec3Tuple } from '#lib/engine/shared/math';

/**
 * The side of every cell, and the spacing of the lattice: half the sea's 3, so the sea's
 * cells sit exactly on it and structures have the detail to curve.
 */
export const CELL = 1.5;
/** A cell is drawn a little smaller than its slot, so the lattice shows. */
export const CELL_FILL = 0.92;

export type Cell = {
    /** Centre of the cell, on the lattice. */
    at: Vec3Tuple;
    /** 0 at the root of its structure, 1 at the far end (a spire's lost top, a tendril's tip). */
    along: number;
    /** The same for every cell of one structure, so the whole of it moves as one. */
    seed: number;
    /** What the cell is, for the skin to treat differently (see `Kind`). */
    kind: number;
};

/**
 * `Portal` is the frame of a door. A `Pod`
 * is the shell of a machine and `PodCore` its lit heart: both read the machine's state.
 */
export const Kind = {
    Body: 0,
    Rib: 1,
    Tendril: 2,
    Float: 3,
    Portal: 4,
    Pod: 6,
    PodCore: 7,
    /** A way between wards: a road, a canal's pipe, a bridge's span. */
    Road: 8,
    Canal: 9,
    Span: 10,
    /** The crown of a machine that leads its group: drawn only while it does. */
    Crown: 11,
    /** A job being made on a machine: a ring round its pod, drawn only while it runs. */
    Module: 12,
    /** A slot of keys, coloured by the shard that holds it. */
    Slot: 13,
    /** The visitor: a hooded figure, and the lit visor in its hood. */
    Avatar: 14,
    AvatarVisor: 15,
    /** An eye of the Watcher's, set on a tendril or a mass: its iris (`along` 0) and slit (`along` 1). */
    Eye: 16,
    /** A ring on the control tower, one segment lit for each term, and another for each lease epoch. */
    Term: 17,
    Lease: 18
} as const;

/** The lattice slot nearest `v`. */
export const snap = (v: number) => Math.round(v / CELL) * CELL + 0;

const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

/** Collects cells, one to a lattice slot (the first to claim a slot keeps it). */
export class Cells {
    private readonly seen = new Set<string>();
    readonly out: Cell[] = [];
    add(x: number, y: number, z: number, along: number, seed: number, kind: number) {
        const [sx, sy, sz] = [snap(x), snap(y), snap(z)];
        const k = key(sx, sy, sz);
        if (this.seen.has(k)) return;
        this.seen.add(k);
        this.out.push({ at: [sx, sy, sz], along: Math.min(1, Math.max(0, along)), seed, kind });
    }
}

export type SpireShape = {
    /** Where its root is (the base is at `y0`). */
    x: number;
    z: number;
    y0?: number;
    height: number;
    /** Radius at the root, in world units. */
    radius: number;
    /** How far it leans over its height, in world units. */
    lean?: [number, number];
    /** How far its line wanders from the lean, in a slow S, in world units. */
    bend?: number;
    /** Swellings up its length: how many, and how much wider (0.3 = a third). */
    bulges?: { count: number; amount: number };
    /** The ribs that wind up it, and how fast. */
    ribs?: number;
    twist?: number;
    /** The thinnest it gets, in world units. */
    core?: number;
    seed: number;
};

/**
 * A woven spire: a hollow tower that narrows as it climbs but never closes, woven from ribs
 * that wind round it, swelling and wandering in a slow S. Taller than the camera can see.
 */
export const spire = (shape: SpireShape): Cell[] => {
    const { x, z, height, radius, seed } = shape;
    const y0 = shape.y0 ?? 0;
    const [leanX, leanZ] = shape.lean ?? [0, 0];
    const bend = shape.bend ?? 0;
    const bulges = shape.bulges ?? { count: 0, amount: 0 };
    const ribs = shape.ribs ?? 5;
    const twist = shape.twist ?? 0.045;
    const core = shape.core ?? CELL * 2.4;
    const cells = new Cells();
    const levels = Math.ceil(height / CELL);
    for (let level = 0; level <= levels; level++) {
        const along = level / levels;
        // narrows quickly at first, then holds a thin core: it never comes to a point
        const swell = 1 + bulges.amount * Math.sin(along * bulges.count * Math.PI * 2 + seed * 6);
        const r = Math.max(core, radius * (1 - 0.8 * Math.sqrt(along)) * swell);
        const cx = x + leanX * along * along + bend * Math.sin(along * Math.PI * 2 + seed * 9);
        const cz = z + leanZ * along * along + bend * Math.cos(along * Math.PI * 1.6 + seed * 5);
        const reach = Math.ceil(r / CELL) + 1;
        for (let i = -reach; i <= reach; i++) {
            for (let j = -reach; j <= reach; j++) {
                const d = Math.hypot(i, j) * CELL;
                if (d > r || d < r - CELL * 1.05) continue;
                // the weave: a rib is solid, between ribs the wall is open; the ribs braid
                const turn = Math.atan2(j, i) / (2 * Math.PI) + 0.5;
                const braid = 0.12 * Math.sin(level * 0.07 + seed * 9);
                const phase = (((turn * ribs + level * twist * ribs + braid + seed * 7) % 1) + 1) % 1;
                const solid = phase < 0.58;
                if (!solid && level % 12 !== 0) continue;
                cells.add(cx + i * CELL, y0 + level * CELL, cz + j * CELL, along, seed, solid ? Kind.Rib : Kind.Body);
            }
        }
    }
    return cells.out;
};

export type FloatShape = {
    x: number;
    y: number;
    z: number;
    radius: number;
    seed: number;
};

/**
 * A mass adrift above nothing: a flattened hollow shell that tapers to a drip below, with
 * a gap under it. Held up by nothing, as in a space that need not be real.
 */
export const floating = (shape: FloatShape): Cell[] => {
    const { x, y, z, radius, seed } = shape;
    const cells = new Cells();
    const reach = Math.ceil(radius / CELL) + 1;
    const depth = radius * 0.7;
    for (let i = -reach; i <= reach; i++)
        for (let j = -reach; j <= reach; j++)
            for (let k = -Math.ceil(depth / CELL) - 6; k <= Math.ceil((radius * 0.35) / CELL); k++) {
                const [px, py, pz] = [i * CELL, k * CELL, j * CELL];
                // wider above, drawn in to a point below
                const below = Math.max(0, -py) / depth;
                const flat = Math.hypot(px, pz) / (radius * (1 - below * 0.92));
                const dome = Math.abs(py) / (py >= 0 ? radius * 0.35 : depth);
                const d = Math.hypot(flat, dome * 0.8);
                if (d > 1 || d < 1 - 1.6 * (CELL / radius)) continue;
                cells.add(x + px, y + py, z + pz, 0.5 + py / (4 * radius), seed, Kind.Float);
            }
    return cells.out;
};

export type TendrilShape = {
    from: Vec3Tuple;
    to: Vec3Tuple;
    /** How far the middle hangs below the straight line. */
    sag?: number;
    /** Cells either side of the line: 0 is a single strand. */
    thickness?: number;
    seed: number;
    /** Detail that makes it a body, not a line. Every part is off unless asked for. */
    detail?: TendrilDetail;
};

export type TendrilDetail = {
    /** Extra cells either side at the root, falling away fast: a muscle that tapers. */
    root?: number;
    /** Strands that twist round the main one near the root (0 to 2). */
    sinew?: number;
    /** Spurs hung from the underside, denser near the root: how many along the whole length. */
    barbs?: number;
    /** A gap in the skin every this many steps, where the lattice shows dark. 0 for none. */
    pits?: number;
    /** The tip curls down and back on itself. */
    hook?: boolean;
};

/** Where the hook begins along a tendril, and how far it curls, in cells. */
const HOOK_FROM = 0.86;
const HOOK_DROP = 4;
const HOOK_BACK = 2.5;

/** A strand that leaves one structure and reaches for another, thinning to its tip. */
export const tendril = (shape: TendrilShape): Cell[] => {
    const { from, to, seed } = shape;
    const sag = shape.sag ?? 0;
    const detail = shape.detail ?? {};
    const cells = new Cells();
    const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const steps = Math.ceil(length / (CELL * 0.7));
    const dx = to[2] - from[2];
    const dz = from[0] - to[0];
    const norm = Math.hypot(dx, dz) || 1;
    // the unit sideways, and the unit along the ground
    const [sx, sz] = [dx / norm, dz / norm];
    const [fx, fz] = [-sz, sx];
    const pitEvery = detail.pits ?? 0;
    const barbEvery = detail.barbs ? Math.max(2, Math.floor(steps / detail.barbs)) : 0;
    const strands = Math.min(2, detail.sinew ?? 0);
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        let x = from[0] + (to[0] - from[0]) * t;
        let z = from[2] + (to[2] - from[2]) * t;
        // a slow sideways meander, so it reads as grown rather than drawn
        const meander = Math.sin(t * Math.PI * 3 + seed * 6.28) * CELL * 1.6 * Math.sin(t * Math.PI);
        let y = from[1] + (to[1] - from[1]) * t - sag * Math.sin(t * Math.PI);
        if (detail.hook && t > HOOK_FROM) {
            const u = (t - HOOK_FROM) / (1 - HOOK_FROM);
            y -= CELL * HOOK_DROP * u * u;
            x -= fx * CELL * HOOK_BACK * Math.sin(u * Math.PI * 0.5) * u;
            z -= fz * CELL * HOOK_BACK * Math.sin(u * Math.PI * 0.5) * u;
        }
        const wide = Math.round((shape.thickness ?? 0) * (1 - t) + (detail.root ?? 0) * Math.pow(1 - t, 3));
        const pit = pitEvery > 0 && i % pitEvery === 0 && wide > 0;
        const cx = x + sx * meander;
        const cz = z + sz * meander;
        for (let a = -wide; a <= wide; a++)
            for (let b = -wide; b <= wide; b++) {
                // a pit takes the skin on the top and flanks, not the core
                if (pit && Math.max(Math.abs(a), Math.abs(b)) === wide && b >= 0) continue;
                cells.add(cx + a * CELL * sx, y + b * CELL, cz + a * CELL * sz, t, seed, Kind.Tendril);
            }
        // sinew: strands wind round the main one, and let go of it two fifths of the way along
        if (t < 0.4)
            for (let k = 0; k < strands; k++) {
                const turn = t * Math.PI * 7 + (k * Math.PI * 2) / strands + seed * 6.28;
                const reach = (wide + 1.5) * CELL;
                cells.add(cx + Math.cos(turn) * reach * sx, y + Math.sin(turn) * reach, cz + Math.cos(turn) * reach * sz, t, seed, Kind.Tendril);
            }
        // barbs: a spur down and back from the underside, longer near the root
        if (barbEvery > 0 && i > 0 && i < steps && i % barbEvery === 0) {
            const len = Math.max(1, Math.round((1 - t) * 3));
            const side = (i / barbEvery) % 2 ? 1 : -1;
            for (let k = 1; k <= len; k++) cells.add(cx + (sx * side - fx) * k * CELL * 0.5, y - (wide + k) * CELL, cz + (sz * side - fz) * k * CELL * 0.5, t, seed, Kind.Tendril);
        }
    }
    return cells.out;
};

export type EyeShape = {
    /** The middle of the eye. */
    at: Vec3Tuple;
    /** Which way it looks, along the ground (any length): it is set flat, facing this way. */
    toward: [number, number];
};

/** Cells either side of an eye's middle, and the iris's inner and outer reach, in cells. */
export const EYE = { half: 3, iris: [2.1, 3.4], slit: 2 } as const;

/**
 * An eye of the Watcher's, flat to the way it looks: a ring of iris round a black slit. The
 * skin turns its slit toward whoever looks, so the angle it faces (as a part of a turn) rides
 * in the cells' `seed`.
 */
export const eye = ({ at, toward }: EyeShape): Cell[] => {
    const cells = new Cells();
    const length = Math.hypot(...toward) || 1;
    const [nx, nz] = [toward[0] / length, toward[1] / length];
    const facing = (Math.atan2(nz, nx) / (Math.PI * 2) + 0.5) % 1;
    const [tx, tz] = [-nz, nx];
    for (let i = -EYE.half; i <= EYE.half; i++)
        for (let j = -EYE.half; j <= EYE.half; j++) {
            const d = Math.hypot(i, j);
            const slit = i === 0 && Math.abs(j) <= EYE.slit;
            if (!slit && (d < EYE.iris[0] || d > EYE.iris[1])) continue;
            cells.add(at[0] + tx * i * CELL, at[1] + j * CELL, at[2] + tz * i * CELL, slit ? 1 : 0, facing, Kind.Eye);
        }
    return cells.out;
};

/**
 * Thin-instance matrices for cells: uniform scale and translation, with `along`, `seed` and
 * `kind` riding in the spare fourth row (indices 3, 7, 11), as the `lattice` shader reads.
 */
/** `size` is the side of a cell as drawn: the city's own unless something fine (hands) says so. */
export const packCells = (cells: readonly Cell[], size = CELL * CELL_FILL) => {
    const matrices = new Float32Array(cells.length * 16);
    cells.forEach((cell, i) => {
        const o = i * 16;
        matrices[o] = size;
        matrices[o + 3] = cell.along;
        matrices[o + 5] = size;
        matrices[o + 7] = cell.seed;
        matrices[o + 10] = size;
        matrices[o + 11] = cell.kind;
        matrices[o + 12] = cell.at[0];
        matrices[o + 13] = cell.at[1];
        matrices[o + 14] = cell.at[2];
        matrices[o + 15] = 1;
    });
    return { matrices, count: cells.length };
};
