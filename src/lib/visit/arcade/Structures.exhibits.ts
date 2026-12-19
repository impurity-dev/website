/** The arcade's room, one structure at a time. */
import type { Exhibit } from '#lib/_storybook/stage/plinth';
import { blocksExhibit } from '#lib/_storybook/stage/structures';
import { Blocks } from '#lib/engine/voxels/town';
import { arcadeBlocks, back, booth, cabinet, change, claw, counter, pinball, scores, shell, STYLES } from '#lib/visit/arcade/room/interior';
import { structure } from '#lib/visit/arcade/room/structure';

const piece = (id: string, title: string, lay: (blocks: Blocks) => void) =>
    blocksExhibit(`arcade-${id}`, `Arcade: ${title}`, () => {
        const blocks = new Blocks();
        lay(blocks);
        return blocks.out;
    });

export const arcadeStructures: readonly Exhibit[] = [
    piece('cabinet', 'a cabinet', (blocks) => cabinet(blocks, [0, 40], 'front', 0.4)),
    piece('cabinet-dead', 'a dead cabinet', (blocks) => cabinet(blocks, [0, 40], 'front', 0.9, true)),
    // each shape of cabinet on its own
    ...STYLES.map((style, i) => piece(`cabinet-${style.shape}`, `a ${style.shape} cabinet`, (blocks) => cabinet(blocks, [0, 40], 'front', 0.15 + i * 0.2, false, style))),
    // each pinball table, and the architecture
    ...[0, 1, 2].map((i) => piece(`pinball-${i}`, `pinball table ${i + 1}`, (blocks) => pinball(blocks, [0, 40], 'left', 0.05 + i * 0.3, i))),
    piece('structure', 'vault, columns, bays, halo, gallery and spiral stair', structure),
    piece('claw', 'claw machine', claw),
    piece('booth', 'booth', booth),
    piece('change', 'change machine', change),
    piece('counter', 'counter', counter),
    piece('scores', 'score board', scores),
    piece('back', 'back wall', back),
    piece('shell', 'the shell of the room', shell),
    blocksExhibit('arcade-room', 'Arcade: the whole room', arcadeBlocks)
];
