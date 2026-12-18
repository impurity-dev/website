import { setShaderFloat, setShaderVector3, type ShaderMaterial, type ShaderUniformDecl } from '@babylonjs/lite';
import type { Vec3Tuple } from '#lib/engine/shared/math';

/** Lightning flash shared by every material that includes the `storm` WGSL chunk. */
export type StormState = {
    /** Current flash brightness, 0..1. */
    flash: number;
    /** Where the light is coming from (the strike). */
    position: Vec3Tuple;
};

export const createStormState = (): StormState => ({ flash: 0, position: [0, 0, 0] });

/** Custom uniforms required by the `storm` WGSL chunk. */
export const STORM_UNIFORMS: readonly ShaderUniformDecl[] = [
    { name: 'flash', type: 'f32' },
    { name: 'flashPos', type: 'vec3<f32>' }
];

export const applyStorm = (material: ShaderMaterial, storm: StormState) => {
    setShaderFloat(material, 'flash', storm.flash);
    setShaderVector3(material, 'flashPos', storm.position);
};
