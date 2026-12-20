/**
 * The cells of a wormhole, in its own frame: x to the right, y up, z ahead of the camera. Rings
 * of cells make its wall (each ring has a phase of its own, so they build and break apart out
 * of step), jagged chains of cells are its lightning, and a few cells far down are the light at
 * its end. Pure: the shader moves them; `packWormhole` makes the thin-instance matrices.
 */
import { CELL } from '#lib/engine/voxels/lattice/lattice';
import { rng } from '#lib/core/data/rng';

/** How long the tunnel is, and where the light at its end stands, ahead of the camera. */
export const TUNNEL = {
    length: 150,
    light: 120,
    rings: 56,
    radii: [9, 13.5, 19, 26] as const
} as const;

export const WormKind = { Wall: 0, Bolt: 5, Light: 6 } as const;

export type WormCell = {
    at: [number, number, number];
    /** A phase for the ring the cell is in (0..1), so rings build and break out of step. */
    ring: number;
    kind: number;
};

/** Cells round the tunnel: every ring at every radius. */
const wall = (random: () => number): WormCell[] => {
    const out: WormCell[] = [];
    for (let r = 0; r < TUNNEL.rings; r++) {
        const z = (r / TUNNEL.rings) * TUNNEL.length;
        const phase = random();
        TUNNEL.radii.forEach((radius, layer) => {
            // the wall is not a clean pipe: it swells and narrows along its length
            const wobble = 1 + 0.16 * Math.sin(r * 0.37 + layer * 1.7);
            const count = Math.max(10, Math.round((2 * Math.PI * radius * wobble) / (CELL * 2.1)));
            for (let i = 0; i < count; i++) {
                // every other ring is turned half a cell, so the wall is woven and not stacked
                const a = ((i + (r % 2) * 0.5 + layer * 0.31) / count) * Math.PI * 2;
                out.push({
                    at: [Math.cos(a) * radius * wobble, Math.sin(a) * radius * wobble, z],
                    ring: (phase + layer * 0.13) % 1,
                    kind: WormKind.Wall
                });
            }
        });
    }
    return out;
};

/** Lightning: chains of cells that cross the tunnel from one wall toward the other. */
const bolts = (random: () => number): WormCell[] => {
    const out: WormCell[] = [];
    for (let b = 0; b < 12; b++) {
        const z = 12 + (b / 12) * (TUNNEL.length - 24);
        const ring = random();
        const a = random() * Math.PI * 2;
        const x = Math.cos(a) * 24;
        const y = Math.sin(a) * 24;
        const [ex, ey] = [-x * (0.5 + random() * 0.5), -y * (0.5 + random() * 0.5)];
        const steps = 20;
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const jitter = (1 - Math.abs(t - 0.5) * 1.2) * 4;
            out.push({
                at: [x + (ex - x) * t + (random() - 0.5) * jitter, y + (ey - y) * t + (random() - 0.5) * jitter, z + (random() - 0.5) * 3],
                ring,
                kind: WormKind.Bolt
            });
        }
    }
    return out;
};

/** The light at the far end: a small disc of cells that the shader makes grow. */
const light = (): WormCell[] => {
    const out: WormCell[] = [];
    for (let i = -3; i <= 3; i++)
        for (let j = -3; j <= 3; j++)
            if (Math.hypot(i, j) <= 3.2)
                out.push({
                    at: [i * CELL * 1.4, j * CELL * 1.4, TUNNEL.light],
                    ring: 0.5,
                    kind: WormKind.Light
                });
    return out;
};

/** Every cell of the wormhole, the same each time. */
export const wormholeCells = (seed = 3): WormCell[] => {
    const random = rng(seed);
    return [...wall(random), ...bolts(random), ...light()];
};

/** Thin-instance matrices: a cell's place in the tunnel, with its ring and kind in the spare row. */
export const packWormhole = (cells: readonly WormCell[]) => {
    const matrices = new Float32Array(cells.length * 16);
    cells.forEach((cell, i) => {
        const o = i * 16;
        matrices[o] = CELL;
        matrices[o + 3] = cell.ring;
        matrices[o + 5] = CELL;
        matrices[o + 10] = CELL;
        matrices[o + 11] = cell.kind;
        matrices[o + 12] = cell.at[0];
        matrices[o + 13] = cell.at[1];
        matrices[o + 14] = cell.at[2];
        matrices[o + 15] = 1;
    });
    return { matrices, count: cells.length };
};
