import { setShaderFloat, setShaderUniform, type ShaderMaterial, type ShaderUniformDecl } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import { smoothstep } from '#lib/engine/shared/ease';

/**
 * The world turning: a calm world (flat, still ground; clean light) becomes the angry one
 * (the ground is moving water, tentacles come out, the light goes red) behind a front that
 * spreads out from where the anger starts. Pure, and mirrored by the `turn` WGSL chunk.
 */
export type Mood = 'calm' | 'turning' | 'angry';

/** How wide the band where the world is changing is, and how fast the front spreads (units a second). */
export const TURN = { band: 260, speed: 170 } as const;
/** A front this far out has taken everything: the angry world, the one there was before. */
export const ANGRY = 1e6;
/** How far a turning front goes before it counts as everywhere. */
const REACH = 4000;
/** The calm world's light: clean cyan, not a trace of red. */
export const TRON: Rgb = [0.1, 0.85, 1];
/** Our hacks: what we make to stand on inside the angry world, in steady warm white (`OUR_LIGHT` in the palette chunk). */
export const OURS: Rgb = [1, 0.82, 0.6];

/** How far the angry world has reached at a point, `front` out from `origin`: 0 calm, 1 turned. */
export const angerAt = (front: number, origin: readonly number[], x: number, z: number) => 1 - smoothstep(front - TURN.band, front, Math.hypot(x - origin[0], z - origin[2]));

export type TurnProps = { origin: readonly [number, number, number] };

export class Turn {
    /** How far out the front is; behind it the world is angry. */
    front = ANGRY;
    readonly origin: readonly [number, number, number];

    constructor(props: TurnProps) {
        this.origin = props.origin;
    }

    get mood(): Mood {
        if (this.front >= ANGRY) return 'angry';
        return this.front <= 0 ? 'calm' : 'turning';
    }

    /** Calm and angry are at once; turning starts the front from the origin, if it is calm. */
    set = (mood: Mood) => {
        if (mood === 'calm') this.front = 0;
        else if (mood === 'angry') this.front = ANGRY;
        else if (this.front <= 0) this.front = 1;
    };

    step = (dt: number) => {
        if (this.mood !== 'turning') return;
        this.front += TURN.speed * dt;
        if (this.front > REACH) this.front = ANGRY;
    };

    angerAt = (x: number, z: number) => angerAt(this.front, this.origin, x, z);
}

/** Custom uniforms the `turn` chunk reads. */
export const turnUniforms = (calm: Rgb = TRON): ShaderUniformDecl[] => [
    { name: 'turnFront', type: 'f32', defaultValue: ANGRY },
    { name: 'turnOrigin', type: 'vec3<f32>', defaultValue: [0, 0, 0] },
    { name: 'calmAccent', type: 'vec4<f32>', defaultValue: [...calm, 1] }
];

export const applyTurn = (material: ShaderMaterial, turn: Turn) => {
    setShaderFloat(material, 'turnFront', turn.front);
    setShaderUniform(material, 'turnOrigin', [...turn.origin]);
};
