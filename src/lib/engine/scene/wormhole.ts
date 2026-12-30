import { Cloud } from '#lib/engine/instancing/cloud';
import { createBox, createShaderMaterial, setShaderFloat, setShaderUniform, type SceneContext } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { Pose } from '#lib/engine/cameras/director';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { packWormhole, wormholeCells } from '#lib/engine/voxels/wormhole-cells';
import { add3, cross3, norm3, scale3, sub3 } from '#lib/engine/voxels/shapes';

/** What the wormhole is doing this frame. */
export type WormState = {
    /** 0 none, 1 whole: the tunnel forms round the camera and breaks away from it. */
    amount: number;
    /** How fast the wall streams past, in units a second. */
    speed: number;
    /** 0..1: the light at the far end coming near, until it is all there is. */
    approach: number;
    /** 0..1: a flash of the whole tunnel. */
    flare: number;
    /** The colour of the place at the end. */
    tint: Rgb;
    /** The tunnel turning about its axis (radians), and how tightly it twists along its length. */
    roll: number;
    twist: number;
};

export const NO_WORMHOLE: WormState = {
    amount: 0,
    speed: 0,
    approach: 0,
    flare: 0,
    tint: [1, 1, 1],
    roll: 0,
    twist: 0
};

/** The camera's own axes, from where it is and where it looks. */
export const axesOf = (pose: Pose): { right: Vec3Tuple; up: Vec3Tuple; forward: Vec3Tuple } => {
    const forward = norm3(sub3(pose.target, pose.position));
    const right = norm3(cross3([0, 1, 0], forward));
    return { right, up: cross3(forward, right), forward };
};

export type WormholeProps = { scene: SceneContext; shaders: ShaderLibrary };

/**
 * A wormhole drawn round the camera: the same tunnel every time, one mesh, moved and made by
 * the shader. Nothing of it shows (no cells are drawn) while it is not in use.
 */
export class Wormhole extends Cloud {
    private scroll = 0;

    constructor(props: WormholeProps) {
        const { scene, shaders } = props;
        const mesh = createBox(scene.surface.engine, { size: 1 });
        mesh.name = 'wormhole';
        const scalar = (name: string) => ({ name, type: 'f32' as const });
        const vector = (name: string) => ({ name, type: 'vec3<f32>' as const });
        const material = createShaderMaterial({
            name: 'wormhole',
            ...shaders.get('wormhole'),
            attributes: ['position', 'normal'],
            uniforms: [
                'view',
                'viewProjection',
                scalar('time'),
                scalar('scroll'),
                scalar('amount'),
                scalar('approach'),
                scalar('flare'),
                scalar('stretch'),
                scalar('roll'),
                scalar('twist'),
                vector('tint'),
                vector('origin'),
                vector('right'),
                vector('up'),
                vector('forward')
            ],
            backFaceCulling: true
        });
        const { matrices, count } = packWormhole(wormholeCells());
        super({ scene, mesh, material, matrices, count });
        this.setActive(false);
    }

    /** Carry the tunnel along with the camera and make it what the trip needs now. */
    update = (dt: number, state: WormState, camera: Pose) => {
        const live = state.amount > 0.001 || state.approach > 0.001;
        if (live !== this.shown) this.setActive(live);
        if (!live) return;
        this.tick(dt);
        this.scroll += state.speed * dt;
        const { right, up, forward } = axesOf(camera);
        const { material } = this;
        setShaderFloat(material, 'scroll', this.scroll);
        setShaderFloat(material, 'amount', state.amount);
        setShaderFloat(material, 'approach', state.approach);
        setShaderFloat(material, 'flare', state.flare);
        // the faster it goes, the more the wall is drawn out into streaks
        setShaderFloat(material, 'stretch', Math.min(6, state.speed / 60));
        setShaderFloat(material, 'roll', state.roll);
        setShaderFloat(material, 'twist', state.twist);
        setShaderUniform(material, 'tint', state.tint);
        setShaderUniform(material, 'origin', camera.position);
        setShaderUniform(material, 'right', right);
        setShaderUniform(material, 'up', up);
        setShaderUniform(material, 'forward', forward);
    };
}

/** Where a point of the tunnel's own frame is in the world (for tests and the camera). */
export const tunnelToWorld = (pose: Pose, local: Vec3Tuple): Vec3Tuple => {
    const { right, up, forward } = axesOf(pose);
    return add3(add3(pose.position, scale3(right, local[0])), add3(scale3(up, local[1]), scale3(forward, local[2])));
};
