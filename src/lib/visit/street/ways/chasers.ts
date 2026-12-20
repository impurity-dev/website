/** Who the ones after you were: plain looks, no umbrellas or luggage to run with. Pure. */
import type { Look } from '#lib/engine/voxels/figures/person';

const HEADS = ['hair', 'long', 'hood', 'cap'] as const;

export const chaserLook = (i: number): Look => {
    const seed = (i * 0.618034 + 0.13) % 1;
    return {
        seed,
        height: 0.95 + 0.2 * ((i * 0.377) % 1),
        head: HEADS[i % HEADS.length],
        umbrella: false,
        lit: false
    };
};
