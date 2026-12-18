/**
 * FOUR NINES' room in voxels, the same kit as the street (`engine/voxels/town.ts`): a carpet that
 * glows under black light, dark walls ringed in neon, a low ceiling of light strips, the
 * glass doors with the street beyond, and everything in it: the cabinet row, more cabinets
 * round the walls, the claw machine, the photo booth, the jukebox, the change machine, the
 * prize counter, the high score wall, the staff door and the corkboard.
 *
 * Pure: cubes out, in the room's own units (the floor at 0). The pieces are in
 * `interior-structure.ts`, `interior-cabinets.ts`, `interior-props.ts` and `interior-people.ts`;
 * this lays them in order.
 */
import { Blocks, type Block } from '#lib/engine/voxels/town';
import { CABINETS, ROOM, ROW_Z } from './room';
import { booth, back, change, claw, counter, scores } from './interior-props';
import { cabinet, pinball, PINBALLS, STYLES } from './interior-cabinets';
import { hall, rigs, shell, walls } from './interior-structure';
import { structure } from './structure';

export { shell, hall, walls, rigs } from './interior-structure';
export { cabinet, pinball, PINBALL, PINBALLS, STYLES } from './interior-cabinets';
export { claw, booth, change, counter, scores, back } from './interior-props';
export { PEOPLE } from './interior-people';

/** Every cube of the room (not its people, who are drawn on joints). */
export const arcadeBlocks = (): Block[] => {
	const blocks = new Blocks();
	// the row: four cabinets toward the door
	CABINETS.forEach((c, i) =>
		cabinet(
			blocks,
			[c.x, ROW_Z],
			'front',
			c.hue,
			'dead' in c,
			STYLES[(i * 2 + 1) % STYLES.length]
		)
	);
	PINBALLS.forEach((p, i) => pinball(blocks, p.at, 'left', p.hue, i));
	// more along the right wall and the back, for the look of a busy room
	for (let z = 36; z < 50; z += 4)
		cabinet(
			blocks,
			[ROOM.right - 3, z],
			'left',
			0.15 + z / 97,
			false,
			STYLES[(z / 4) % STYLES.length]
		);
	for (let z = 36; z < 44; z += 4)
		cabinet(
			blocks,
			[ROOM.left + 3, z],
			'right',
			0.7 + z / 101,
			false,
			STYLES[(z / 4 + 2) % STYLES.length]
		);
	claw(blocks);
	booth(blocks);
	change(blocks);
	counter(blocks);
	scores(blocks);
	back(blocks);
	hall(blocks);
	walls(blocks);
	rigs(blocks);
	structure(blocks);
	shell(blocks);
	return blocks.out;
};
