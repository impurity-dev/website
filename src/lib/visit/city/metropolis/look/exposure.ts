/**
 * The stretch of a way that is being watched, if the visitor is coming to one: written by whoever
 * runs the ambushes, read by what draws the eye's beam. Pure data, like `rising`.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Sight } from '#lib/kit/stealth';
import type { Rgb } from '#lib/content/locations';
import { CELL, Cells, Kind, type Cell } from '#lib/engine/voxels/lattice/lattice';

/** A point along a watched stretch, and which way is across it. */
export type Mark = { at: Vec3Tuple; across: [number, number] };

export type Exposure = {
    at: Vec3Tuple | undefined;
    radius: number;
    sight: Sight;
    /** The stretch itself, end to end, for marking out. */
    line: readonly Mark[];
    /** Seconds into the part of the round it is in. */
    since: number;
};

export const exposure: Exposure = {
    at: undefined,
    radius: 0,
    sight: 'clear',
    since: 0,
    line: []
};

/** What the marks glow with: go, make ready, wait. Brighter than white, so that they bloom. */
export const WATCH_GLOW: Record<Sight, Rgb> = {
    clear: [0.2, 2.2, 0.8],
    turning: [3.4, 1.7, 0.15],
    sweeping: [5, 0.15, 0.15]
};

/** How far either side of the middle of the way the marks stand. */
const BESIDE = CELL * 3;
/** How tall the posts at either end are, in cells. */
const POST = 5;

/** The cells that mark a watched stretch: a rail down each side, and a post at each corner. */
export const watchedCells = (line: readonly Mark[]): Cell[] => {
    const cells = new Cells();
    line.forEach(({ at, across }, i) => {
        const end = i === 0 || i === line.length - 1;
        for (const side of [-1, 1]) {
            const [x, z] = [at[0] + across[0] * side * BESIDE, at[2] + across[1] * side * BESIDE];
            const height = end ? POST : 1;
            for (let up = 0; up < height; up++) cells.add(x, at[1] + up * CELL, z, 0, 0.5, Kind.Body);
        }
    });
    return cells.out;
};

/** The most cells a stretch is marked with. */
export const WATCH_ROOM = 160;
