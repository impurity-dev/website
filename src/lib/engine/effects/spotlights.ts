import { setShaderUniform, type ShaderMaterial, type ShaderUniformDecl } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { Vec3Tuple } from '#lib/engine/shared/math';

/** A pool of light that falls on whatever blocks are inside it. */
export type Spot = { at: Vec3Tuple; radius: number; colour: Rgb };

export const SPOT_COUNT = 5;

/** Custom uniforms required by the `spotlights` WGSL chunk. */
export const spotUniforms = (): ShaderUniformDecl[] =>
    Array.from({ length: SPOT_COUNT }, (_, i): ShaderUniformDecl[] => [
        { name: `spot${i}`, type: 'vec4<f32>', defaultValue: [0, 0, 0, 0] },
        { name: `spotTint${i}`, type: 'vec4<f32>', defaultValue: [0, 0, 0, 0] }
    ]).flat();

export const applySpots = (material: ShaderMaterial, spots: readonly Spot[]) => {
    for (let i = 0; i < SPOT_COUNT; i++) {
        const spot = spots[i];
        setShaderUniform(material, `spot${i}`, spot ? [...spot.at, spot.radius] : [0, 0, 0, 0]);
        setShaderUniform(material, `spotTint${i}`, spot ? [...spot.colour, 0] : [0, 0, 0, 0]);
    }
};
