/**
 * The five doors: one for each section of the résumé, each a structure of its own that hangs
 * in front of the building the section lives in. A door is a frame (`Kind.Portal`) round a
 * mouth (`Kind.Film`), a rippling sheet of cells; each takes the colour of the place it opens
 * on, and brightens as it is reached for. Their shapes say what the place is:
 *
 * - about, the Registry: an iris, rings of identity round a still centre;
 * - skills, the Platform Works: three rings, interlocked, each turned from the others;
 * - experience, the Ledger Archive: a gate of stacked courses, one for each place worked;
 * - projects, the Derived Yards: a ring with nodes reached by strands, a graph;
 * - contact, the Relay: an arch with its piers in the water, a bridge to somewhere else.
 *
 * Pure: shapes in, cells out. Every door faces west, down the road the camera looks along.
 */
import { CELL, Cells, Kind, type Cell } from '$lib/engine/voxels/lattice';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { BUILDINGS as SECTION_BUILDINGS } from '$lib/features/topology';
import { buildingOf } from './plan';

/** The sections that have a door, in the order of their colours (`tint0..tint4`). */
export const DOORS = Object.keys(SECTION_BUILDINGS) as readonly string[];

/** How far in front of its bay a door hangs. */
export const STANDOFF = 16;

/** The seed that tells the shader which door a cell belongs to (it reads `floor(seed * 5)`). */
export const seedOfDoor = (section: string) => (DOORS.indexOf(section) + 0.5) / DOORS.length;

type Builder = {
	/** A point on the door's own plane: `u` across (north-south), `v` up. */
	at: (u: number, v: number, along: number, kind?: number, depth?: number) => void;
	ring: (r: number, thick?: number, tilt?: number, from?: number, to?: number) => void;
	film: (r: number) => void;
	line: (a: [number, number], b: [number, number], thick?: number, along?: number) => void;
	block: (u: number, v: number, half: number, along?: number) => void;
};

const builder = (cells: Cells, [cx, cy, cz]: Vec3Tuple, seed: number): Builder => {
	const at: Builder['at'] = (u, v, along, kind = Kind.Portal, depth = 0) =>
		cells.add(cx + depth, cy + v, cz + u, along, seed, kind);
	return {
		at,
		// a ring in the door's plane, optionally turned about the vertical so it interlocks with others
		ring: (r, thick = 1, tilt = 0, from = 0, to = 1) => {
			const steps = Math.ceil((2 * Math.PI * r) / (CELL * 0.6));
			for (let i = 0; i <= steps; i++) {
				const t = from + ((to - from) * i) / steps;
				const a = t * Math.PI * 2;
				for (let k = 0; k < thick; k++) {
					const rr = r + k * CELL;
					const [u, v] = [Math.cos(a) * rr, Math.sin(a) * rr];
					at(u * Math.cos(tilt), v, t, Kind.Portal, u * Math.sin(tilt));
				}
			}
		},
		// the sheet in the mouth: every other cell, so it is a veil and not a wall
		film: (r) => {
			const n = Math.ceil(r / CELL);
			for (let i = -n; i <= n; i++)
				for (let j = -n; j <= n; j++) {
					const d = Math.hypot(i, j) * CELL;
					if (d > r || (i + j) % 2 !== 0) continue;
					at(i * CELL, j * CELL, d / r, Kind.Film);
				}
		},
		line: (a, b, thick = 1, along = 0) => {
			const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
			const steps = Math.ceil(length / (CELL * 0.7));
			for (let i = 0; i <= steps; i++) {
				const t = i / steps;
				for (let k = 0; k < thick; k++)
					at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + k * CELL, along || t);
			}
		},
		block: (u, v, half, along = 0) => {
			for (let i = -half; i <= half; i++)
				for (let j = -half; j <= half; j++)
					for (let k = -half; k <= half; k++)
						at(u + i * CELL, v + j * CELL, along, Kind.Portal, k * CELL);
		}
	};
};

const SHAPES: Record<string, (b: Builder, centre: Vec3Tuple) => void> = {
	// an iris: two rings, and the spokes between them, round a still centre
	about: (b) => {
		b.ring(15, 2);
		b.ring(8, 1);
		for (let i = 0; i < 12; i++) {
			const a = (i / 12) * Math.PI * 2;
			b.line([Math.cos(a) * 8, Math.sin(a) * 8], [Math.cos(a) * 15, Math.sin(a) * 15], 1, i / 12);
		}
		b.film(8);
	},
	// three rings, each turned from the next, so that they lock
	skills: (b) => {
		for (const tilt of [-0.9, 0, 0.9]) b.ring(13, 1, tilt);
		b.film(9);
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
		b.film(10);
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
		b.film(9);
	},
	// an arch with piers down into the water, and a deck under it: a bridge to elsewhere
	contact: (b, centre) => {
		b.ring(16, 2, 0, 0, 0.5);
		const down = centre[1] + 6;
		b.line([-16, 0], [-16, -down], 2, 0.1);
		b.line([16, 0], [16, -down], 2, 0.9);
		b.line([-16, -8], [16, -8], 1, 0.5);
		b.film(11);
	}
};

/** The middle of a section's door: the point to go through. */
export const doorMouth = (section: string): Vec3Tuple => {
	const bay = buildingOf(SECTION_BUILDINGS[section].machine);
	return [bay.at[0] - STANDOFF, bay.at[1], bay.at[2]];
};

/** One section's door: where it hangs, and the cells that make it. */
export const doorCells = (section: string): Cell[] => {
	const centre = doorMouth(section);
	const cells = new Cells();
	SHAPES[section](builder(cells, centre, seedOfDoor(section)), centre);
	return cells.out;
};

/** All five. */
export const portalCells = (): Cell[] => DOORS.flatMap(doorCells);
