/**
 * Point lights that fall on the town's cubes: each with its place, reach and colour, packed into
 * one buffer the `town` shader walks. Those who light something choose which, every frame. Pure.
 */
import type { Spot } from './spotlights';

/** How many the shader walks (`LAMP_COUNT` in `town.fragment.wgsl`; a test keeps them equal). */
export const LAMP_COUNT = 16;

/** Two vec4s each: place and reach, then colour. Those past the count are dropped. */
export const packLamps = (lamps: readonly Spot[], out: Float32Array<ArrayBuffer> = new Float32Array(LAMP_COUNT * 8)) => {
    out.fill(0);
    lamps.slice(0, LAMP_COUNT).forEach(({ at, radius, colour }, i) => {
        out.set([...at, radius], i * 8);
        out.set([...colour, 0], i * 8 + 4);
    });
    return out;
};
