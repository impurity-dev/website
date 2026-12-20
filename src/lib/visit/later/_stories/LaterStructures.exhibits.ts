/** The safehouse and the way to it, one structure at a time. */
import type { Exhibit } from '#lib/_storybook/stage/plinth';
import { cellsExhibit, voxelsExhibit } from '#lib/_storybook/stage/structures';
import { rng } from '#lib/core/data/rng';
import { buoyCells, coverVoxels, groundCells, STATIONS, wreckCells } from '#lib/visit/later/approach';
import { buildSafehouseVoxels, SAFEHOUSE_SCALE } from '#lib/visit/later/safehouse';
import { shoreCells } from '#lib/visit/later/shore';

export const laterStructures: readonly Exhibit[] = [
    voxelsExhibit('safehouse-room', 'Safehouse: the room', () => buildSafehouseVoxels(rng(3)), {
        scale: SAFEHOUSE_SCALE
    }),
    cellsExhibit('shore-ground', 'Shore: the ground', groundCells),
    cellsExhibit('shore-cells', 'Shore: the harbour', shoreCells),
    cellsExhibit('shore-wrecks', 'Shore: the wrecks', () => wreckCells(rng(5))),
    cellsExhibit('shore-buoy', 'Shore: the buoy', buoyCells),
    // station 0 has the buoy; the others have a wreck ahead of them
    ...STATIONS.map((_, i) => i)
        .filter((i) => i > 0)
        .map((i) => voxelsExhibit(`shore-cover-${i}`, `Shore: wreck ahead of station ${i + 1}`, () => coverVoxels(i, rng(7))))
];
