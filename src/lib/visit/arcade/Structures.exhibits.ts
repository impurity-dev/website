/** The arcade's room, one structure at a time. */
import type { Exhibit } from '#lib/engine/stage/plinth';
import { blocksExhibit } from '#lib/engine/stage/structures';
import { Blocks } from '#lib/engine/voxels/town';
import {
	arcadeBlocks,
	back,
	booth,
	cabinet,
	change,
	claw,
	counter,
	scores,
	shell
} from './interior';

const piece = (id: string, title: string, lay: (blocks: Blocks) => void) =>
	blocksExhibit(`arcade-${id}`, `Arcade: ${title}`, () => {
		const blocks = new Blocks();
		lay(blocks);
		return blocks.out;
	});

export const arcadeStructures: readonly Exhibit[] = [
	piece('cabinet', 'a cabinet', (blocks) => cabinet(blocks, [0, 40], 'front', 0.4)),
	piece('cabinet-dead', 'a dead cabinet', (blocks) =>
		cabinet(blocks, [0, 40], 'front', 0.9, true)
	),
	piece('claw', 'claw machine', claw),
	piece('booth', 'booth', booth),
	piece('change', 'change machine', change),
	piece('counter', 'counter', counter),
	piece('scores', 'score board', scores),
	piece('back', 'back wall', back),
	piece('shell', 'the shell of the room', shell),
	blocksExhibit('arcade-room', 'Arcade: the whole room', arcadeBlocks)
];
