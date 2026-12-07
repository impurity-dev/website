/**
 * The Edge in the city's voxel look (`docs/PLAN.md` 1b): where clients come in. Its machines'
 * bays (ingress, then the registry) hang on the west front of a tall office tower, built with
 * the street's kit where the ward's spire stood; south of it a row of offices and hostels on a
 * deck over the water, lamps along their fronts. North of the tower stays open: the ride up to
 * Service Row climbs that way, and the Registry's door hangs out over the water to the west.
 *
 * Laid on a grid of its own: `u` east (the tower's front faces west, to the harbour), `s` south,
 * carried into the world by `EDGE_FRAME`. Pure.
 */
import { rng } from '$lib/engine/shared/rng';
import {
	box,
	building,
	COARSE,
	FINE,
	putter,
	styleOf,
	type Building
} from '$lib/engine/voxels/facade';
import { Blocks, Material, type Block, type Frame } from '$lib/engine/voxels/town';
import { BAY, BUILDINGS, faceOf, placeOf } from './plan';

const [CX, , CZ] = placeOf('edge').centre;
/** Where the grid's `u = 0` is: some way west of the ward, so every front is at a `u` over 0. */
const WEST = 40;

/** The Edge's grid in the world: `u` east, `s` south (`+z`): the world's own axes, moved. */
export const EDGE_FRAME: Frame = {
	at: ([u, y, s]) => [CX - WEST + u, y, CZ + s],
	x: [1, 0, 0],
	z: [0, 0, 1]
};

/** Where a world point is on the Edge's grid: `[u, s]`. */
export const onEdge = (x: number, z: number): [number, number] => [x - CX + WEST, z - CZ];

/**
 * Its measures: the floor (the feet's ground), the tower's front (the wall the bays are set
 * against, where the spire's was), how far it runs north to south and back, and how high; the
 * south row's front and run.
 */
export const EDGE = {
	floor: 5.6,
	/**
	 * The tower's west front: a little behind the bays (whose backs are `BAY.size / 2` in from
	 * their centres), who hang off it on brackets; far enough back that the stand before them
	 * and the causeway's last tiles keep clear of it.
	 */
	front: WEST - faceOf('edge') + BAY.size * 0.5 + 5.5,
	tower: { s0: -27, s1: 27, depth: 45, storeys: 15, setback: 11 },
	row: { front: 6, s0: 33, s1: 84, depth: 24 },
	/** The deck: before the row's front (the stand is on it) and north to the rock, on piles. */
	deck: { top: 5.6, piles: -8, before: 16, s0: -14 }
} as const;

/** The tower the bays hang on, and the row to its south, no two neighbours the same height. */
export const EDGE_BUILDINGS: readonly Building[] = (() => {
	const random = rng(53);
	const { tower, row } = EDGE;
	const out: Building[] = [
		{
			side: 1,
			s0: tower.s0,
			s1: tower.s1,
			storeys: tower.storeys,
			depth: tower.depth,
			seed: random(),
			style: {
				...styleOf(random, tower.storeys),
				setback: tower.setback,
				balconies: false,
				fireEscape: false,
				// shuttered: an awning would reach over the stand
				shop: 'shutter',
				neon: true,
				antenna: true,
				tank: true
			}
		}
	];
	let s = row.s0;
	let last = 0;
	while (s < row.s1 - 8) {
		const width = Math.min(row.s1 - s, 12 + Math.floor(random() * 4) * 3);
		let storeys = 4 + Math.floor(random() * 5);
		if (storeys === last) storeys = storeys === 8 ? 5 : storeys + 1;
		last = storeys;
		out.push({
			side: 1,
			s0: s,
			s1: s + width,
			storeys,
			depth: row.depth - Math.floor(random() * 3) * 3,
			seed: random(),
			style: styleOf(random, storeys)
		});
		s += width;
	}
	return out;
})();

/** Where a building's front is, by which it is. */
const frontOf = (b: Building) => (b === EDGE_BUILDINGS[0] ? EDGE.front : EDGE.row.front);

/** The deck the south row stands on, on piles, with a kerb along its west edge. */
const deck = (blocks: Blocks) => {
	const { row, deck: d } = EDGE;
	const put = putter(blocks, 0.29, d.top, d.piles);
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
	// a kerb along its west edge, over the water
	for (let s = d.s0; s < row.s1 + 3; s += FINE)
		put(west + FINE / 2, d.top + FINE / 2, s, Material.Stone);
};

/** A lamp before a front: a pole, an arm out west over the way, a lantern. */
const lamps = (blocks: Blocks) => {
	EDGE_BUILDINGS.slice(1).forEach((b, i) => {
		if (i % 2) return;
		const put = putter(blocks, b.seed, EDGE.floor + 10, EDGE.floor);
		const [u, s] = [EDGE.row.front - 2, (b.s0 + b.s1) / 2];
		for (let y = EDGE.floor; y < EDGE.floor + 9; y += FINE / 2)
			put(u, y, s, Material.Metal, FINE / 2);
		for (let d = 0; d < 2.5; d += FINE / 2) put(u - d, EDGE.floor + 9, s, Material.Metal, FINE / 2);
		put(u - 2.5, EDGE.floor + 9 - FINE, s, Material.Lantern);
	});
};

/** The brackets each bay hangs on: steel arms from the tower's front to the bay's back, top and bottom. */
const brackets = (blocks: Blocks) => {
	const put = putter(blocks, 0.71, EDGE.floor + 60, EDGE.floor);
	for (const bay of BUILDINGS.filter((b) => b.ward === 'edge')) {
		const [u, s] = onEdge(bay.at[0], bay.at[2]);
		const back = u + bay.size / 2;
		for (const dy of [-bay.size / 2 + 1, bay.size / 2 - 1])
			for (const ds of [-bay.size / 2 + 1.5, bay.size / 2 - 1.5])
				box(
					put,
					[back - FINE, EDGE.front],
					[bay.at[1] + dy, bay.at[1] + dy + FINE],
					[s + ds, s + ds + FINE],
					Material.Metal
				);
	}
};

/** Where you stand at the Edge: on the deck before the south row, looking north at the tower. */
export const EDGE_STAND = EDGE_FRAME.at([EDGE.row.front - 10, EDGE.floor, 36]);

/** Every cube of the Edge, on its own grid. */
export const edgeBlocks = (): Block[] => {
	const blocks = new Blocks([0, EDGE.floor, 0]);
	for (const b of EDGE_BUILDINGS) building(blocks, b, { floor: EDGE.floor, face: frontOf(b) });
	brackets(blocks);
	lamps(blocks);
	deck(blocks);
	return blocks.out;
};
