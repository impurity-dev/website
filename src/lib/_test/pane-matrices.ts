/** Test helpers: the matrices the glass is drawn by, read back from the `Pane`s a placing sets. */
import { Pane } from '#lib/engine/effects/surface/pane';
import { placeDoors, placePanes, type PaneSpec, type WreckGlass } from '#lib/visit/street/fx/street-glass';
import { placePanes as placeArcadePanes, PANES } from '#lib/visit/arcade/look/panes';
import type { Frame } from '#lib/engine/voxels/town';
import type { Vec3Tuple } from '#lib/engine/math/math';

/** Every pane's 16 floats, one after the other. */
const matricesOf = (items: readonly Pane[]) => {
    const out = new Float32Array(items.length * 16);
    items.forEach((item, i) => item.writeMatrix(out, i * 16));
    return out;
};

const fresh = (n: number) => Array.from({ length: n }, () => new Pane());

export const paneMatrices = (panes: readonly PaneSpec[], offset: number | undefined, built: number | undefined, open: number, wreck?: WreckGlass) => {
    const items = fresh(panes.length);
    placePanes(items, panes, offset, built, open, wreck);
    return matricesOf(items);
};

export const arcadeDoors = (shut: number, built?: { elapsed: number; focus: Vec3Tuple }) => {
    const items = fresh(2);
    placeDoors(items, shut, built);
    return matricesOf(items);
};

export const arcadePaneMatrices = (frame: Frame) => {
    const items = fresh(PANES.length);
    placeArcadePanes(items, frame);
    return matricesOf(items);
};
