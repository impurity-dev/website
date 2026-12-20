/**
 * A tentacle slung low over the first leg's `wires` way, too low to run under and high enough to
 * slide under (`PARKOUR.wires`): it comes out of the right-hand wall and reaches in over the
 * pavement, no further than the way, so every other way passes it by. Grown only once the world has turned, like the other
 * tentacles (the shader hides it calm). Pure.
 */
import { tendril } from '#lib/engine/voxels/lattice/lattice';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { COARSE, FLOOR, HALF, STREET_FEET } from '#lib/visit/street/layout';

/** Where it lies along the street, and how far over the feet its underside hangs at the crossing. */
export const DUCK = { s: 239, u: 11.6, tip: 7, under: 4.9, seed: 0.31 } as const;

export const duck = (blocks: Blocks) => {
    const wall = FLOOR + 9;
    // at the way (`DUCK.u`) it hangs with its centre half a cube over the underside
    const k = Math.sin((Math.PI * (HALF - DUCK.u)) / (HALF - DUCK.tip));
    const sag = (wall - (STREET_FEET + DUCK.under + COARSE / 2)) / k;
    const cells = tendril({
        from: [HALF, wall, DUCK.s],
        to: [DUCK.tip, wall, DUCK.s - 1],
        sag,
        thickness: 1,
        seed: DUCK.seed
    });
    for (const { at, along } of cells) for (const dy of along < 0.7 ? [0, COARSE] : [0]) blocks.add(at[0], at[1] + dy, at[2], COARSE, Material.Tendril, DUCK.seed, along);
};
