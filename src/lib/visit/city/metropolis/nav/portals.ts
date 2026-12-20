/**
 * The five doors: one for each section of the résumé, each a structure of its own that hangs
 * in front of the building the section lives in. A door is a frame of cells (`Kind.Portal`)
 * round a mouth you go through, lit by a `Portal` sheet (`MOUTHS`); each takes the colour of
 * the place it opens on, and brightens as it is reached for. Their shapes say what the place is:
 *
 * - about, the Registry: an iris, rings of identity round a still centre;
 * - skills, the Platform Works: three rings, interlocked, each turned from the others;
 * - experience, the Ledger Archive: a gate of stacked courses, one for each place worked;
 * - projects, the Derived Yards: a ring with nodes reached by strands, a graph;
 * - contact, the Relay: an arch with its piers in the water, a bridge to somewhere else.
 *
 * Pure: shapes in, cells out. Every door faces west, down the road the camera looks along.
 */
import { isSectionId, type SectionId } from '#lib/content/locations';
import { CELL, Cells, Kind, type Cell } from '#lib/engine/voxels/lattice/lattice';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { BUILDINGS as SECTION_BUILDINGS } from '#lib/sims/topology';
import { buildingOf } from './plan';

/** The sections that have a door, in the order of their colours (`tint0..tint4`). */
export const DOORS: readonly SectionId[] = Object.keys(SECTION_BUILDINGS).filter(isSectionId);

/** How far in front of its bay a door hangs. */
export const STANDOFF = 16;

/** The seed that tells the shader which door a cell belongs to (it reads `floor(seed * 5)`). */
export const seedOfDoor = (section: SectionId) => (DOORS.indexOf(section) + 0.5) / DOORS.length;

type BuilderProps = {
    cells: Cells;
    centre: Vec3Tuple;
    seed: number;
};

/** Lays a door's cells on its own plane: points, rings, lines and blocks. */
class Builder {
    private readonly cells: Cells;
    private readonly centre: Vec3Tuple;
    private readonly seed: number;

    constructor(props: BuilderProps) {
        const { cells, centre, seed } = props;
        this.cells = cells;
        this.centre = centre;
        this.seed = seed;
    }

    /** A point on the door's own plane: `u` across (north-south), `v` up. */
    at = (u: number, v: number, along: number, kind: number = Kind.Portal, depth = 0) => {
        const [cx, cy, cz] = this.centre;
        this.cells.add(cx + depth, cy + v, cz + u, along, this.seed, kind);
    };

    /** A ring in the door's plane, optionally turned about the vertical so it interlocks with others. */
    ring = (r: number, thick = 1, tilt = 0, from = 0, to = 1) => {
        const steps = Math.ceil((2 * Math.PI * r) / (CELL * 0.6));
        for (let i = 0; i <= steps; i++) {
            const t = from + ((to - from) * i) / steps;
            const a = t * Math.PI * 2;
            for (let k = 0; k < thick; k++) {
                const rr = r + k * CELL;
                const [u, v] = [Math.cos(a) * rr, Math.sin(a) * rr];
                this.at(u * Math.cos(tilt), v, t, Kind.Portal, u * Math.sin(tilt));
            }
        }
    };

    line = (a: [number, number], b: [number, number], thick = 1, along = 0) => {
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const steps = Math.ceil(length / (CELL * 0.7));
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            for (let k = 0; k < thick; k++) this.at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + k * CELL, along || t);
        }
    };

    block = (u: number, v: number, half: number, along = 0) => {
        for (let i = -half; i <= half; i++)
            for (let j = -half; j <= half; j++) for (let k = -half; k <= half; k++) this.at(u + i * CELL, v + j * CELL, along, Kind.Portal, k * CELL);
    };
}

const SHAPES: Record<SectionId, (b: Builder, centre: Vec3Tuple) => void> = {
    // an iris: two rings, and the spokes between them, round a still centre
    about: (b) => {
        b.ring(15, 2);
        b.ring(8, 1);
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            b.line([Math.cos(a) * 8, Math.sin(a) * 8], [Math.cos(a) * 15, Math.sin(a) * 15], 1, i / 12);
        }
    },
    // three rings, each turned from the next, so that they lock
    skills: (b) => {
        for (const tilt of [-0.9, 0, 0.9]) b.ring(13, 1, tilt);
    },
    // courses of an archive laid one on another either side of a tall mouth
    experience: (b) => {
        const [half, high] = [18, 24];
        for (let course = 0; course < 5; course++) {
            const v = -high + course * 4 * CELL * 0.85;
            // a lintel course at the top of each stack and courses stepping in at the sides
            b.line([-half, v], [-half + 9, v], 2, course / 5);
            b.line([half - 9, v], [half, v], 2, course / 5);
        }
        b.line([-half, -high], [-half, high], 3, 0.1);
        b.line([half, -high], [half, high], 3, 0.9);
        b.line([-half, high], [half, high], 3, 0.5);
    },
    // a ring, and nodes round it that strands reach: a graph with one node open
    projects: (b) => {
        b.ring(9, 2);
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + 0.3;
            const [u, v] = [Math.cos(a) * 21, Math.sin(a) * 21];
            b.block(u, v, 1, i / 6);
            b.line([Math.cos(a) * 11, Math.sin(a) * 11], [u, v], 1, i / 6);
        }
    },
    // an arch with piers down into the water, and a deck under it: a bridge to elsewhere
    contact: (b, centre) => {
        b.ring(16, 2, 0, 0, 0.5);
        const down = centre[1] + 6;
        b.line([-16, 0], [-16, -down], 2, 0.1);
        b.line([16, 0], [16, -down], 2, 0.9);
        b.line([-16, -8], [16, -8], 1, 0.5);
    }
};

/** The opening of each door: half its width and height, and whether it is round. */
export const MOUTHS: Record<SectionId, { half: readonly [number, number]; round?: boolean }> = {
    about: { half: [8, 8], round: true },
    skills: { half: [9, 9], round: true },
    experience: { half: [9, 22] },
    projects: { half: [9, 9], round: true },
    contact: { half: [11, 11], round: true }
};

/** The middle of a section's door: the point to go through. */
export const doorMouth = (section: SectionId): Vec3Tuple => {
    const bay = buildingOf(SECTION_BUILDINGS[section].machine);
    return [bay.at[0] - STANDOFF, bay.at[1], bay.at[2]];
};

/** One section's door: where it hangs, and the cells that make it. */
export const doorCells = (section: SectionId): Cell[] => {
    const centre = doorMouth(section);
    const cells = new Cells();
    SHAPES[section](new Builder({ cells, centre, seed: seedOfDoor(section) }), centre);
    return cells.out;
};

/** All five. */
export const portalCells = (): Cell[] => DOORS.flatMap(doorCells);
