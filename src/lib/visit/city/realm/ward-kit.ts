/**
 * What the wards in the street's voxel look (`towns.ts`) are all made with, over the building
 * kit (`engine/voxels/facade.ts`): a ward's own grid, a row of buildings no two neighbours
 * alike, the deck they stand on, lamps, the brackets the machines' bays hang on, a footbridge,
 * a crane and a shipping container. Pure.
 */
import {
	box,
	COARSE,
	FINE,
	putter,
	styleOf,
	type Building,
	type Put,
	type Style
} from '$lib/engine/voxels/facade';
import { Blocks, Material, type Frame } from '$lib/engine/voxels/town';
import type { WardId } from '$lib/sims/topology';
import { BAY, BUILDINGS, faceOf, placeOf } from './plan';

/** Where a ward's grid has its `u = 0`: some way west of the ward, so every front is at a `u` over 0. */
export const WEST = 40;

/** A ward's own grid: the world's axes, moved. `u` runs east, `s` along `+z`. */
export const wardGrid = (ward: WardId) => {
	const [cx, , cz] = placeOf(ward).centre;
	const frame: Frame = {
		at: ([u, y, s]) => [cx - WEST + u, y, cz + s],
		x: [1, 0, 0],
		z: [0, 0, 1]
	};
	/** Where a world point is on the grid: `[u, s]`. */
	const on = (x: number, z: number): [number, number] => [x - cx + WEST, z - cz];
	return { frame, on };
};

/** The front the bays hang off: a little behind them, so they stand out on brackets. */
export const bayFront = (ward: WardId) => WEST - faceOf(ward) + BAY.size * 0.5 + 5.5;

/**
 * A row of buildings from `s0` to `s1`, `low` to `high` storeys, no two neighbours the same
 * height (one that would be takes `again` once it is at the top).
 */
export const rowOf = (
	random: () => number,
	{ s0, s1, depth }: { s0: number; s1: number; depth: number },
	{ low, high, again, shop }: { low: number; high: number; again: number; shop?: Style['shop'] }
): Building[] => {
	const out: Building[] = [];
	let s = s0;
	let last = 0;
	while (s < s1 - 8) {
		const width = Math.min(s1 - s, 12 + Math.floor(random() * 4) * 3);
		let storeys = low + Math.floor(random() * (high - low + 1));
		if (storeys === last) storeys = storeys === high ? again : storeys + 1;
		last = storeys;
		out.push({
			side: 1,
			s0: s,
			s1: s + width,
			storeys,
			depth: depth - Math.floor(random() * 3) * 3,
			seed: random(),
			style: { ...styleOf(random, storeys), ...(shop && { shop }) }
		});
		s += width;
	}
	return out;
};

/** A deck on piles over the water, with a kerb along its west edge. */
export const deck = (
	blocks: Blocks,
	d: { west: number; east: number; s0: number; s1: number; top: number; piles: number },
	seed: number
) => {
	const put = putter(blocks, seed, d.top, d.piles);
	box(put, [d.west, d.east + 3], [d.top - COARSE, d.top], [d.s0, d.s1 + 3], Material.Stone, COARSE);
	for (let s = d.s0 + 4; s <= d.s1; s += 9)
		for (let u = d.west + 3; u <= d.east; u += 9)
			box(
				put,
				[u, u + COARSE],
				[d.piles, d.top - COARSE],
				[s, s + COARSE],
				Material.Concrete,
				COARSE
			);
	for (let s = d.s0; s < d.s1 + 3; s += FINE)
		put(d.west + FINE / 2, d.top + FINE / 2, s, Material.Stone);
};

/** A lamp before every other building of a row: a pole, an arm out west over the way, a lantern. */
export const lampsBefore = (
	blocks: Blocks,
	row: readonly Building[],
	front: number,
	floor: number
) => {
	row.forEach((b, i) => {
		if (i % 2) return;
		const put = putter(blocks, b.seed, floor + 10, floor);
		const [u, s] = [front - 2, (b.s0 + b.s1) / 2];
		for (let y = floor; y < floor + 9; y += FINE / 2) put(u, y, s, Material.Metal, FINE / 2);
		for (let d = 0; d < 2.5; d += FINE / 2) put(u - d, floor + 9, s, Material.Metal, FINE / 2);
		put(u - 2.5, floor + 9 - FINE, s, Material.Lantern);
	});
};

/** The brackets each bay hangs on: steel arms from the front to the bay's back, top and bottom. */
export const hangBays = (
	blocks: Blocks,
	ward: WardId,
	front: number,
	floor: number,
	seed: number
) => {
	const { on } = wardGrid(ward);
	const put = putter(blocks, seed, floor + 60, floor);
	for (const bay of BUILDINGS.filter((b) => b.ward === ward)) {
		const [u, s] = on(bay.at[0], bay.at[2]);
		const back = u + bay.size / 2;
		for (const dy of [-bay.size / 2 + 1, bay.size / 2 - 1])
			for (const ds of [-bay.size / 2 + 1.5, bay.size / 2 - 1.5])
				box(
					put,
					[back - FINE, front],
					[bay.at[1] + dy, bay.at[1] + dy + FINE],
					[s + ds, s + ds + FINE],
					Material.Metal
				);
	}
};

/** A footbridge along `s`: a floor at `y`, rails, and a truss under it. */
export const footbridge = (
	blocks: Blocks,
	b: { u0: number; u1: number; y: number; s0: number; s1: number; floor: number }
) => {
	const put = putter(blocks, 0.47, b.floor + 90, b.floor);
	const { u0, u1, y, s0, s1 } = b;
	box(put, [u0, u1], [y - FINE, y], [s0, s1], Material.Metal);
	for (const u of [u0, u1 - FINE])
		box(put, [u, u + FINE], [y, y + 2 * FINE], [s0, s1], Material.Trim);
	for (let s = s0; s < s1; s += 3) {
		box(put, [u0, u0 + FINE], [y - 3, y - FINE], [s, s + FINE], Material.Metal);
		box(put, [u1 - FINE, u1], [y - 3, y - FINE], [s, s + FINE], Material.Metal);
	}
};

/** A crane: a braced tower with a lit cab, its jib reaching out toward `-u`, a hook hung from it. */
export const crane = (blocks: Blocks, [u, s]: [number, number], floor: number, seed = 0.61) => {
	const high = 46;
	const put = putter(blocks, seed, floor + high + 6, floor);
	// four legs, braced every so often
	for (const du of [-2.25, 2.25])
		for (const ds of [-2.25, 2.25])
			box(
				put,
				[u + du, u + du + FINE],
				[floor, floor + high],
				[s + ds, s + ds + FINE],
				Material.Metal
			);
	for (let y = floor + 6; y < floor + high; y += 6) {
		box(put, [u - 2.25, u + 3], [y, y + FINE], [s - 2.25, s - 1.5], Material.Awning);
		box(put, [u - 2.25, u + 3], [y, y + FINE], [s + 2.25, s + 3], Material.Awning);
	}
	// the cab, its window lit, and the jib reaching out over the way and back
	box(
		put,
		[u - 3, u + 3.75],
		[floor + high, floor + high + 4.5],
		[s - 3, s + 3.75],
		Material.Awning
	);
	box(
		put,
		[u - 3.75, u - 3],
		[floor + high + 1.5, floor + high + 3],
		[s - 1.5, s + 2.25],
		Material.Warm
	);
	box(put, [u - 34, u + 12], [floor + high + 4.5, floor + high + 6], [s, s + 1.5], Material.Metal);
	// a cable down from the jib's end, and its hook
	for (let y = floor + 18; y < floor + high + 4.5; y += FINE)
		put(u - 30, y, s + FINE, Material.Trim, FINE / 2);
	box(put, [u - 31, u - 29], [floor + 16, floor + 18], [s, s + 1.5], Material.Metal);
	put(u - 33.5, floor + high + 6.5, s + FINE, Material.Neon);
};

/** A shipping container, 3 across (up to `u`), 3 high and 6.75 long, ribbed down its `+u` side. */
export const container = (put: Put, [u, y, s]: [number, number, number]) => {
	box(put, [u - 3, u], [y, y + 3], [s, s + 6.75], Material.Awning, FINE, true);
	for (let d = s; d < s + 6.75; d += 1.5)
		for (let yy = y + FINE / 2; yy < y + 3; yy += FINE)
			put(u + FINE / 2, yy, d + FINE / 2, Material.Trim);
};
