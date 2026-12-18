import { setShaderFloat, setShaderUniform, type ShaderMaterial, type ShaderUniformDecl } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';

/** What the gates are throwing onto the water and the steps before them. */
export type DoorLight = {
    /** One per gate: its colour scaled by how brightly it burns, and where its face is. */
    doors: { colour: Rgb; x: number; z: number }[];
    /** How open the eye is, 0..1. */
    eye: number;
};

const DOOR_COUNT = 5;

/** Custom uniforms required by the `door-light` WGSL chunk. */
export const doorLightUniforms = (): ShaderUniformDecl[] => [
    ...Array.from({ length: DOOR_COUNT }, (_, i): ShaderUniformDecl => ({
        name: `door${i}`,
        type: 'vec4<f32>',
        defaultValue: [0, 0, 0, 0]
    })),
    ...Array.from({ length: DOOR_COUNT }, (_, i): ShaderUniformDecl => ({
        name: `doorX${i}`,
        type: 'f32',
        defaultValue: 0
    })),
    { name: 'eyeGlow', type: 'f32', defaultValue: 1 }
];

export const applyDoorLight = (material: ShaderMaterial, { doors, eye }: DoorLight) => {
    doors.slice(0, DOOR_COUNT).forEach(({ colour: [r, g, b], x, z }, i) => {
        setShaderFloat(material, `doorX${i}`, x);
        setShaderUniform(material, `door${i}`, [r, g, b, z]);
    });
    setShaderFloat(material, 'eyeGlow', eye);
};
