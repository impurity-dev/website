/**
 * Service Row in the city's voxel look (`docs/PLAN.md` 1b): where requests are routed and
 * worked. Its machines' bays (the gateways, then the platform's) hang on the west front of a
 * tall stack built with the street's kit where the ward's spire stood; a lower slab stands to
 * its north, a gantry across the gap between them; south of it a row of sheds and depots on a
 * deck over the water, lamps along their fronts. The Platform Works' door hangs out over the
 * water to the west.
 *
 * Laid on a grid of its own: `u` east (the stack's front faces west), `s` south, carried into
 * the world by `SERVICE_FRAME`. Pure.
 */
import { rng } from '$lib/engine/shared/rng';
import {
	box,
	building,
	COARSE,
	FINE,
	putter,
	STOREY,
	styleOf,
	type Building
} from '$lib/engine/voxels/facade';
import { Blocks, Material, type Block, type Frame } from '$lib/engine/voxels/town';
import { BAY, BUILDINGS, faceOf, placeOf } from './plan';

const [CX, , CZ] = placeOf('service-row').centre;
/** Where the grid's `u = 0` is: some way west of the ward, so every front is at a `u` over 0. */
const WEST = 40;

/** Service Row's grid in the world: `u` east, `s` south (`+z`): the world's own axes, moved. */
export const SERVICE_FRAME: Frame = {
	at: ([u, y, s]) => [CX - WEST + u, y, CZ + s],
	x: [1, 0, 0],
	z: [0, 0, 1]
};

/** Where a world point is on Service Row's grid: `[u, s]`. */
export const onService = (x: number, z: number): [number, number] => [x - CX + WEST, z - CZ];

/**
 * Its measures: the floor (the feet's ground), the stack's front (the wall the bays are set
 * against, where the spire's was), how far it runs along and back, and how high; the slab to its
 * north and the row to its south; the deck they stand on.
 */
export const SERVICE = {
	floor: 5.6,
	/** The stack's west front: a little behind the bays, who hang off it on brackets. */
	front: WEST - faceOf('service-row') + BAY.size * 0.5 + 5.5,
	stack: { s0: -27, s1: 27, depth: 45, storeys: 19, setback: 14 },
	slab: { s0: -66, s1: -39, depth: 30, storeys: 11 },
	row: { front: 6, s0: 44, s1: 95, depth: 24 },
	/** The deck: before the row's front (the stand is on it) and north to the slab, on piles. */
	deck: { top: 5.6, piles: -8, before: 16, s0: -14 },
	/** The gantry across the gap between the stack and the slab: the storey it runs at. */
	gantry: 7
} as const;

/** The stack the bays hang on, the slab to its north and the sheds to its south, no two neighbours the same height. */
export const SERVICE_BUILDINGS: readonly Building[] = (() => {
	const random = rng(67);
	const { stack, slab, row } = SERVICE;
	const out: Building[] = [
		{
			side: 1,
			s0: stack.s0,
			s1: stack.s1,
			storeys: stack.storeys,
			depth: stack.depth,
			seed: random(),
			style: {
				...styleOf(random, stack.storeys),
				setback: stack.setback,
				balconies: false,
				fireEscape: false,
				// shuttered: an awning would reach over the stand
				shop: 'shutter',
				neon: true,
				antenna: true,
				dish: true,
				tank: true
			}
		},
		{
			side: 1,
			s0: slab.s0,
			s1: slab.s1,
			storeys: slab.storeys,
			depth: slab.depth,
			seed: random(),
			style: { ...styleOf(random, slab.storeys), setback: undefined, shop: 'shutter', dish: true }
		}
	];
	let s = row.s0;
	let last = 0;
	while (s < row.s1 - 8) {
		const width = Math.min(row.s1 - s, 12 + Math.floor(random() * 4) * 3);
		let storeys = 3 + Math.floor(random() * 4);
		if (storeys === last) storeys = storeys === 6 ? 4 : storeys + 1;
		last = storeys;
		out.push({
			side: 1,
			s0: s,
			s1: s + width,
			storeys,
			depth: row.depth - Math.floor(random() * 3) * 3,
			seed: random(),
			style: { ...styleOf(random, storeys), shop: 'shutter' }
		});
		s += width;
	}
	return out;
})();

/** Where a building's front is, by which it is. */
const frontOf = (b: Building) =>
	b === SERVICE_BUILDINGS[0]
		? SERVICE.front
		: b === SERVICE_BUILDINGS[1]
			? SERVICE.front + 6
			: SERVICE.row.front;

/** The deck the whole ward stands on, on piles, with a kerb along its west edge. */
const deck = (blocks: Blocks) => {
	const { row, deck: d } = SERVICE;
	const put = putter(blocks, 0.31, d.top, d.piles);
	const west = row.front - d.before;
	box(
		put,
		[west, row.front + row.depth + 3],
		[d.top - COARSE, d.top],
		[d.s0, row.s1 + 3],
		Material.Stone,
		COARSE
	);
	for (let s = d.s0 + 4; s <= row.s1; s += 9)
		for (let u = west + 3; u <= row.front + row.depth; u += 9)
			box(
				put,
				[u, u + COARSE],
				[d.piles, d.top - COARSE],
				[s, s + COARSE],
				Material.Concrete,
				COARSE
			);
	for (let s = d.s0; s < row.s1 + 3; s += FINE)
		put(west + FINE / 2, d.top + FINE / 2, s, Material.Stone);
};

/** A lamp before a front: a pole, an arm out west over the way, a lantern. */
const lamps = (blocks: Blocks) => {
	SERVICE_BUILDINGS.slice(2).forEach((b, i) => {
		if (i % 2) return;
		const put = putter(blocks, b.seed, SERVICE.floor + 10, SERVICE.floor);
		const [u, s] = [SERVICE.row.front - 2, (b.s0 + b.s1) / 2];
		for (let y = SERVICE.floor; y < SERVICE.floor + 9; y += FINE / 2)
			put(u, y, s, Material.Metal, FINE / 2);
		for (let d = 0; d < 2.5; d += FINE / 2)
			put(u - d, SERVICE.floor + 9, s, Material.Metal, FINE / 2);
		put(u - 2.5, SERVICE.floor + 9 - FINE, s, Material.Lantern);
	});
};

/** The brackets each bay hangs on: steel arms from the stack's front to the bay's back, top and bottom. */
const brackets = (blocks: Blocks) => {
	const put = putter(blocks, 0.73, SERVICE.floor + 60, SERVICE.floor);
	for (const bay of BUILDINGS.filter((b) => b.ward === 'service-row')) {
		const [u, s] = onService(bay.at[0], bay.at[2]);
		const back = u + bay.size / 2;
		for (const dy of [-bay.size / 2 + 1, bay.size / 2 - 1])
			for (const ds of [-bay.size / 2 + 1.5, bay.size / 2 - 1.5])
				box(
					put,
					[back - FINE, SERVICE.front],
					[bay.at[1] + dy, bay.at[1] + dy + FINE],
					[s + ds, s + ds + FINE],
					Material.Metal
				);
	}
};

/** A gantry across the gap between the slab and the stack: a floor, rails and a truss under it. */
const gantry = (blocks: Blocks) => {
	const { stack, slab, floor, gantry: k } = SERVICE;
	const put = putter(blocks, 0.47, floor + 90, floor);
	const y = floor + k * STOREY;
	const [u0, u1] = [SERVICE.front + 12, SERVICE.front + 17];
	const [s0, s1] = [slab.s1 - 0.5, stack.s0 + 0.5];
	box(put, [u0, u1], [y - FINE, y], [s0, s1], Material.Metal);
	for (const u of [u0, u1 - FINE])
		box(put, [u, u + FINE], [y, y + 2 * FINE], [s0, s1], Material.Trim);
	for (let s = s0; s < s1; s += 3) {
		box(put, [u0, u0 + FINE], [y - 3, y - FINE], [s, s + FINE], Material.Metal);
		box(put, [u1 - FINE, u1], [y - 3, y - FINE], [s, s + FINE], Material.Metal);
	}
};

/** Where you stand in Service Row: on the deck before the sheds, looking north at the stack. */
export const SERVICE_STAND = SERVICE_FRAME.at([SERVICE.row.front - 10, SERVICE.floor, 36]);

/** Every cube of Service Row, on its own grid. */
export const serviceBlocks = (): Block[] => {
	const blocks = new Blocks([0, SERVICE.floor, 0]);
	for (const b of SERVICE_BUILDINGS)
		building(blocks, b, { floor: SERVICE.floor, face: frontOf(b) });
	brackets(blocks);
	gantry(blocks);
	lamps(blocks);
	deck(blocks);
	return blocks.out;
};
