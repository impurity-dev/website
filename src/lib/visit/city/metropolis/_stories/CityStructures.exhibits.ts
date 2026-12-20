/** Every voxel structure of the city, one at a time: wards, wall, skyline, pods, lattice. */
import type { Exhibit } from '#lib/_storybook/stage/plinth';
import { blocksExhibit, cellsExhibit } from '#lib/_storybook/stage/structures';
import { Blocks } from '#lib/engine/voxels/town';
import { rng } from '#lib/core/data/rng';
import { CIRCUIT_FLOOR, giantOf, GIANTS, PARTS } from '#lib/visit/city/metropolis/build/circuits';
import { allPodCells, POD_SLOTS } from '#lib/visit/city/metropolis/build/pods';
import { BAYS, tower, TOWERS, wallBay } from '#lib/visit/city/metropolis/skyline/rampart';
import { colossiCells, LATTICE_WARDS, wardCells } from '#lib/visit/city/metropolis/skyline/spires';
import { portalCells } from '#lib/visit/city/metropolis/nav/portals';
import { TOWNS } from '#lib/visit/city/metropolis/wards/towns';
import { bridge, shore, towers, WATERFRONT_FRAME } from '#lib/visit/city/metropolis/skyline/waterfront';
import { RAMPART } from '#lib/visit/city/metropolis/skyline/rampart';

/** A part of the waterfront on its grid, by itself. */
const waterfront = (id: string, title: string, lay: (blocks: Blocks) => void) =>
    blocksExhibit(
        `city-${id}`,
        `City: ${title}`,
        () => {
            const blocks = new Blocks({ origin: [0, CIRCUIT_FLOOR, 0] });
            lay(blocks);
            return blocks.out;
        },
        WATERFRONT_FRAME
    );

export const cityStructures: readonly Exhibit[] = [
    // each ward's buildings, as the town shader draws them
    ...TOWNS.map((town) => blocksExhibit(`ward-${town.ward}`, `Ward: ${town.ward}`, town.blocks, town.frame)),
    waterfront('bridge', 'the span bridge', bridge),
    waterfront('bridge-towers', 'the bridge towers', towers),
    waterfront('shore', 'the far shore', shore),
    // the skyline's giant parts, one of each kind
    ...PARTS.map((kind) =>
        blocksExhibit(
            `city-giant-${kind}`,
            `Skyline: ${kind}`,
            () => {
                const giant = GIANTS.find((g) => g.kind === kind)!;
                const blocks = new Blocks({ origin: [0, CIRCUIT_FLOOR, 0] });
                giantOf(blocks, giant, rng(409));
                return blocks.out;
            },
            WATERFRONT_FRAME
        )
    ),
    // the wall: its towers, and each bay
    ...TOWERS.map((t, i) =>
        blocksExhibit(`wall-tower-${i}`, `Wall: tower ${i + 1}`, () => {
            const blocks = new Blocks({ origin: [0, RAMPART.foot, 0] });
            tower(blocks, t);
            return blocks.out;
        })
    ),
    ...BAYS.map((bay, i) =>
        blocksExhibit(`wall-bay-${i}`, `Wall: bay ${i + 1}`, () => {
            const blocks = new Blocks({ origin: [0, RAMPART.foot, 0] });
            wallBay(blocks, bay);
            return blocks.out;
        })
    ),
    // what grows out of the wards, as the lattice draws it
    // (the wards drawn in the town look grow none)
    ...LATTICE_WARDS.filter((ward) => wardCells(ward).length > 0).map((ward) => cellsExhibit(`lattice-${ward}`, `Lattice: ${ward}`, () => wardCells(ward))),
    cellsExhibit('lattice-colossi', 'Lattice: the colossi', () => colossiCells()),
    cellsExhibit('lattice-portals', 'Lattice: the doors', portalCells),
    cellsExhibit('pods', 'Pods', allPodCells, { shader: 'pods', states: POD_SLOTS * 2 })
];
