/**
 * A place on the lattice. A place is composed in its own small units (its objects, its camera
 * stands, its labels); here it is made `PLACE_SCALE` times larger and every block of it becomes
 * cells of the one lattice, the same size as the city's. What a cell looks like is a swatch (a
 * colour and how much it burns); what it belongs to is a group, so that one object can flare, or
 * be hidden, without the mesh being rebuilt.
 *
 * Pure: blocks in, cells out.
 */
import { Registry } from '#lib/core/lifecycle/registry';
import type { Rgb } from '#lib/content/locations';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { CELL, Cells, type Cell } from './lattice';
import { Motion, type Voxel } from '#lib/engine/voxels/block';

/** World units to a unit of a place's own: its common block becomes one or two cells a side. */
export const PLACE_SCALE = 2.5;

/** How a cell moves, carried in its `along`: held still, hovering, or with light flowing by. */
export const Flow = { still: 0, hover: 0.5, flow: 1 } as const;

/** Blocks smaller than this that drift or fall are dust: as whole cells they would be noise. */
const DUST = 0.3;
/** The least of its own slot that a block meaning to touch its neighbours takes up. */
const FILLED = 0.95;

/** A colour and how much it burns. */
type Swatch = [number, number, number, number];

export type Latticed = {
    cells: Cell[];
    /** `kind` of a cell is the number of its swatch here. */
    palette: Swatch[];
    /** `seed` of a cell is the number of its group: the order the groups were given in. */
    groups: number;
};

const isDust = (v: Voxel) => (v.m === Motion.Orbit || v.m === Motion.Fall) && (typeof v.s === 'number' ? v.s : Math.max(...(v.s ?? [1, 1, 1]))) < DUST;

const flowOf = (m: Motion | undefined) => (m === Motion.Bob ? Flow.hover : m === Motion.Pulse || m === Motion.Blink ? Flow.flow : Flow.still);

/** The lattice coordinates a block covers along one axis: at least the one nearest its middle. */
const span = (centre: number, size: number): number[] => {
    // blocks are drawn a shade smaller than their slots; given that back, ones that touch leave no
    // slot between them unclaimed
    const half = size / FILLED / 2;
    const from = Math.ceil((centre - half) / CELL - 1e-6);
    const to = Math.ceil((centre + half) / CELL - 1e-6) - 1;
    if (to < from) return [Math.round(centre / CELL) * CELL + 0];
    return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * CELL + 0);
};

const round = (v: number, step: number) => Math.round(v / step) * step;

/**
 * Turn groups of blocks into cells. A lattice slot belongs to the first block that claims it, in
 * the order of `claim` (by default the order given), so put what matters most first. A group in
 * `apart` keeps slots of its own: for things that take one another's place, as a raised arm and
 * a resting one.
 */
export const latticed = (
    groups: readonly (readonly Voxel[])[],
    { scale = PLACE_SCALE, claim = groups.map((_, i) => i), apart = [] }: { scale?: number; claim?: readonly number[]; apart?: readonly number[] } = {}
): Latticed => {
    const shared = new Cells();
    const out: Cell[][] = [];
    const palette: Swatch[] = [];
    const known = new Registry<number>({ what: 'swatch' });
    const swatch = (c: Rgb, e: number) => {
        const s: Swatch = [round(c[0], 0.01), round(c[1], 0.01), round(c[2], 0.01), round(e, 0.25)];
        const key = s.join();
        let at = known.find(key);
        if (at === undefined) {
            at = palette.push(s) - 1;
            known.add(key, at);
        }
        return at;
    };
    for (const group of claim) {
        const cells = apart.includes(group) ? new Cells() : shared;
        if (cells !== shared) out.push(cells.out);
        for (const v of groups[group]) {
            if (isDust(v)) continue;
            const size: Vec3Tuple = typeof v.s === 'number' ? [v.s, v.s, v.s] : (v.s ?? [1, 1, 1]);
            const [xs, ys, zs] = [0, 1, 2].map((i) => span(v.p[i] * scale, size[i] * scale));
            const kind = swatch(v.c, v.e ?? 0);
            const along = flowOf(v.m);
            for (const x of xs) for (const y of ys) for (const z of zs) cells.add(x, y, z, along, group, kind);
        }
    }
    return { cells: [shared.out, ...out].flat(), palette, groups: groups.length };
};

/**
 * The table the `place` shader reads: a vec4 for each group (how hot it is, whether it is there),
 * then one for each swatch. A cell's `kind` is moved past the groups to point at its own.
 */
export const placeTable = ({ cells, palette, groups }: Latticed) => {
    const table = new Float32Array((groups + palette.length) * 4);
    for (let g = 0; g < groups; g++) table[g * 4 + 1] = 1;
    palette.forEach((s, i) => table.set(s, (groups + i) * 4));
    return { table, cells: cells.map((c) => ({ ...c, kind: c.kind + groups })) };
};
