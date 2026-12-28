/**
 * The city's attack when it catches you in the chase (TUTORIAL 16.2): a tentacle of its own
 * voxels whips out of the right-hand wall a few paces ahead of you and across your way. It is
 * built once, ahead of `s` 0, and the shader carries it along the street to wherever you are
 * struck (`StreetSet.acted`). Pure.
 */
import { tendril } from '#lib/engine/voxels/lattice/lattice';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { COARSE, FLOOR, HALF } from '#lib/visit/street/layout';

/** Where it comes from and lashes to, ahead of you (toward the shut end, lower `s`), and how long it takes. */
export const LASH = {
    from: [HALF - 0.5, FLOOR + 1, -18],
    to: [-3, FLOOR + 5, -8],
    seconds: 1.9
} as const;

export const lash = (blocks: Blocks) => {
    const cells = tendril({
        from: [...LASH.from],
        to: [...LASH.to],
        // low over the way, at chest to eye height, so it crosses in front of you (owner, 2026-12-28: it "aims really high" and no tentacle was seen)
        sag: 1.5,
        thickness: 1,
        seed: 0.77
    });
    for (const c of cells) blocks.add(c.at[0], c.at[1], c.at[2], COARSE, Material.Lash, 0.77, c.along);
};
