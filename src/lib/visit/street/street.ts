/**
 * The street you land in, as cubes: a narrow street on the edge of the grid, west of the harbour,
 * closed at both ends (a shuttered building, the arcade), a proper voxel city (the owner,
 * 2026-12-04). Put together here from its parts: `layout` (its measures and grid), `buildings`,
 * `furniture` (road, pavements, rail, stall, vending, wires and lanterns, tentacles), `train`
 * and `signs`. Its cubes are laid on the street's own grid (`STREET_FRAME` turns them into the
 * world), each of a material (`engine/voxels/town.ts`). The turn reaches it like everything
 * else: calm it is cool and still; angry it is red, it sways, its lanterns go out one by one and
 * tentacles grow out of its walls. Pure.
 */
import { Blocks, type Block } from '$lib/engine/voxels/town';
import { FLOOR } from './layout';
import { train } from './train';
import { BUILDINGS, building, behind, arcade, gate } from './buildings';
import { road, pavements, vending, stall, overhead, tentacles, brackets } from './furniture';
import { inBore, railway } from './station';
import { people } from './people';
import { lash } from './lash';
import { hurled, riftRing } from './fall';
import { inPassage, quarter } from './quarter';

export * from './layout';
export * from './train';
export * from './buildings';
export * from './furniture';
export * from './signs';
export * from './people';
export * from './station';
export * from './quarter';

/** The whole street as cubes on its own grid (see `STREET_FRAME`). */
export const streetBlocks = (): Block[] => {
	// the grid stands on the floor, so every row of cubes does too
	const blocks = new Blocks([0, FLOOR, 0]);
	// the line runs through the buildings in tunnels: nothing of theirs in its bore
	// and the ways to the quarter behind the left-hand row through their ground floors
	blocks.keepOut = (u, y, s) => inBore(u, y, s) || inPassage(u, y, s);
	BUILDINGS.forEach((b) => building(blocks, b));
	blocks.keepOut = inBore;
	quarter(blocks);
	blocks.keepOut = undefined;
	// the people first, among what stands in the street, so a stool never takes a sitter's place
	people(blocks);
	// the city's attack, hidden until it strikes, before the road and the lanterns take its slots
	lash(blocks);
	hurled(blocks);
	riftRing(blocks);
	arcade(blocks);
	// the train first, so its lit windows keep their slots in its hollow body
	train(blocks);
	railway(blocks);
	pavements(blocks);
	vending(blocks);
	stall(blocks);
	overhead(blocks);
	brackets(blocks);
	tentacles(blocks);
	gate(blocks);
	blocks.keepOut = inBore;
	behind(blocks);
	blocks.keepOut = undefined;
	// last, so whatever stands in the road keeps its place
	road(blocks);
	return blocks.out;
};
