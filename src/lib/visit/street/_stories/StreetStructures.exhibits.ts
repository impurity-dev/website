/** Every voxel structure of the street, one at a time: each is a function of `Blocks`. */
import { blocksExhibit } from '#lib/_storybook/stage/structures';
import type { Exhibit } from '#lib/_storybook/stage/plinth';
import { Blocks, type Block } from '#lib/engine/voxels/town';
import { billboards } from '#lib/visit/street/signage/ads';
import { alley } from '#lib/visit/street/buildings/chase-alley';
import { alleys, reaching, shadow } from '#lib/visit/street/buildings/side-alleys';
import { approachBlocks } from '#lib/visit/street/rail/rail-approach';
import { arcade, behind, building, BUILDINGS, gate } from '#lib/visit/street/buildings/buildings';
import { cafe } from '#lib/visit/street/buildings/cafe';
import { entrance } from '#lib/visit/street/rail/entrance';
import { hurled, riftRing } from '#lib/visit/street/fx/fall';
import { brackets, overhead, pavements, road, stall, tentacles, vending } from '#lib/visit/street/buildings/furniture';
import { grasping } from '#lib/visit/street/plunge/holes';
import { landmarks } from '#lib/visit/street/town/landmarks';
import { FLOOR, STREET_FRAME } from '#lib/visit/street/layout';
import { lash } from '#lib/visit/street/fx/lash';
import { mouthBlocks, MOUTHS } from '#lib/visit/street/plunge/mouth';
import { quarter } from '#lib/visit/street/town/quarter';
import { roofs } from '#lib/visit/street/buildings/roofs';
import { railway } from '#lib/visit/street/rail/station';
import { streetBlocks } from '#lib/visit/street/street';
import { train } from '#lib/visit/street/ways/train';

/** One piece of the street, laid on the street's grid by itself. */
const piece = (id: string, title: string, lay: (blocks: Blocks) => void): Exhibit =>
    blocksExhibit(
        `street-${id}`,
        `Street: ${title}`,
        (): Block[] => {
            const blocks = new Blocks({ origin: [0, FLOOR, 0] });
            lay(blocks);
            return blocks.out;
        },
        STREET_FRAME
    );

export const streetStructures: readonly Exhibit[] = [
    piece('road', 'road', road),
    piece('pavements', 'pavements', pavements),
    piece('vending', 'vending machines', vending),
    piece('stall', 'noodle stall', stall),
    piece('cafe', 'espresso bar', cafe),
    piece('overhead', 'overhead cables', overhead),
    piece('brackets', 'brackets', brackets),
    piece('tentacles', 'tentacles', tentacles),
    piece('billboards', 'billboards', billboards),
    piece('train', 'train', train),
    piece('railway', 'railway and station', railway),
    piece('arcade', 'arcade front', arcade),
    piece('gate', 'gate', gate),
    piece('behind', 'quarter behind the rows', behind),
    piece('quarter', 'quarter', quarter),
    piece('roofs', 'roofs', roofs),
    piece('alley', 'alley', alley),
    piece('alleys', 'side alleys', alleys),
    piece('shadow', 'shadow of the alleys', shadow),
    piece('reaching', 'what reaches from the alleys', reaching),
    piece('entrance', 'the way in', entrance),
    piece('landmarks', 'landmarks', landmarks),
    piece('lash', "the city's lash", lash),
    piece('hurled', 'the thrown thing', hurled),
    piece('rift-ring', 'the portal ring', riftRing),
    piece('grasping', 'what grasps from the holes', grasping),
    ...MOUTHS.map((_, i) => piece(`mouth-${i}`, `mouth ${i + 1}`, (blocks) => mouthBlocks(blocks, i))),
    // every fifth building of the two rows (38 in all, alike in kind), each on its own
    ...BUILDINGS.flatMap((b, i) => (i % 5 === 0 ? [[b, i] as const] : [])).map(([b, i]) =>
        piece(`building-${i}`, `building ${i + 1} (${b.side > 0 ? 'right' : 'left'}, ${b.storeys} storeys)`, (blocks) => building(blocks, b))
    ),
    blocksExhibit('street-approach', 'Street: the way to it', approachBlocks, STREET_FRAME),
    blocksExhibit('street-whole', 'Street: the whole of it', streetBlocks, STREET_FRAME)
];
