import { setShaderFloat, setShaderUniform, type ShaderMaterial, type ShaderUniformDecl } from '@babylonjs/lite';
import type { Vec3Tuple } from '#lib/engine/shared/math';

/**
 * The world built round you as you arrive: the ground spreads out from your feet, then every
 * structure rises out of it, bottom up, behind a rippling front that burns bright where it
 * passes. A cube is there once the front has reached it. Pure, and mirrored by the `build`
 * WGSL chunk (a test keeps the numbers equal).
 */
export const BUILD = {
    /** How fast the ground spreads out from the feet (units a second). */
    spread: 110,
    /** What counts as ground: up to this far over the feet's floor. */
    ground: 2,
    /** How long the ground lies bare before anything rises (the dive's white is clearing). */
    hold: 1.4,
    /** How fast the rising spreads out after it, and past how far everything rises with the farthest. */
    travel: 90,
    reach: 220,
    /** The longest a structure takes to rise, top to bottom (it slows as it climbs). */
    rise: 3,
    /** The height over which the rise eases (units). */
    ease: 70,
    /** How far the front ripples ahead and behind (seconds). */
    ripple: 0.3,
    /** How long a cube takes to come in, and how long it glows after. */
    pop: 0.35,
    glow: 0.8
} as const;

/**
 * How a build is paced: the arrival's own (`BUILD`), or another for something watched from far
 * off (a city rising across the water).
 */
export type BuildShape = {
    hold: number;
    travel: number;
    reach: number;
    rise: number;
    ease: number;
    /** Each patch of ground starts in a moment of its own, up to this long after: many at once. */
    scatter?: number;
};

/** How long a whole build takes, the farthest and tallest last. */
export const buildSeconds = ({ hold, travel, reach, rise, scatter = 0 }: BuildShape = BUILD) => hold + reach / travel + scatter + rise + BUILD.ripple + BUILD.pop + BUILD.glow;

export const BUILD_SECONDS = buildSeconds();

/** A build this far along has finished: the default, so anything not built is simply there. */
export const BUILT = 1e6;

/**
 * When the front reaches a point, in seconds from the start, built from `focus` (the feet): the
 * latest it can be, where patches are scattered.
 */
export const builtAt = (focus: Vec3Tuple, [x, y, z]: Vec3Tuple, { hold, travel, reach, rise, ease, scatter = 0 }: BuildShape = BUILD) => {
    const dist = Math.hypot(x - focus[0], z - focus[2]);
    const up = y - focus[1];
    if (up < BUILD.ground) return dist / BUILD.spread;
    const ripple = BUILD.ripple * Math.sin(x * 0.11 + z * 0.07) * Math.sin(z * 0.09 - x * 0.05);
    const climb = rise * (1 - Math.exp(-up / ease));
    return hold + Math.min(dist, reach) / travel + scatter + climb + ripple;
};

const shapeOf = ({ hold, travel, reach, rise }: BuildShape) => [hold, travel, reach, rise];

/** Custom uniforms the `build` chunk reads. */
export const buildUniforms = (): ShaderUniformDecl[] => [
    { name: 'built', type: 'f32', defaultValue: BUILT },
    { name: 'builtFocus', type: 'vec3<f32>', defaultValue: [0, 0, 0] },
    { name: 'builtShape', type: 'vec4<f32>', defaultValue: shapeOf(BUILD) },
    { name: 'builtEase', type: 'f32', defaultValue: BUILD.ease },
    { name: 'builtScatter', type: 'f32', defaultValue: 0 }
];

/** Seconds into the build (or `BUILT`), from where it started, at its pace. */
export const applyBuild = (material: ShaderMaterial, elapsed: number, focus: Vec3Tuple, shape: BuildShape = BUILD) => {
    setShaderFloat(material, 'built', elapsed);
    setShaderUniform(material, 'builtFocus', focus);
    setShaderUniform(material, 'builtShape', shapeOf(shape));
    setShaderFloat(material, 'builtEase', shape.ease);
    setShaderFloat(material, 'builtScatter', shape.scatter ?? 0);
};
