/** Rain that falls round the eyes wherever they are, a streak at a time (restored for the street). */
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import {
    addToScene,
    createBox,
    createShaderMaterial,
    removeFromScene,
    setShaderFloat,
    setShaderUniform,
    setThinInstanceCount,
    setThinInstances,
    type Mesh,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { applyStorm, STORM_UNIFORMS, type StormState } from './storm';

/** Ground the rain does not reach: its middle, which way it runs, how far, and how high. */
export type Roof = {
    at: [number, number];
    axis: [number, number];
    along: number;
    across: number;
    top: number;
};

export type RainOptions = {
    count: number;
    /** Rain fills a box of ±radius around the camera on X/Z… */
    radius: number;
    /** …and this tall, starting `below` units under the camera. */
    height: number;
    below: number;
    /** Mean fall speed (units/s) and horizontal wind (units/s on X, Z). */
    speed: number;
    wind: [number, number];
    /** Streak cross-section and length. */
    thickness: number;
    length: number;
};

export const RAIN: RainOptions = {
    // heavy rain (owner, 2026-12-08)
    count: 11000,
    radius: 40,
    height: 50,
    below: 16,
    speed: 38,
    wind: [-4, 2],
    thickness: 0.03,
    length: 2.1
};

/**
 * Streak voxels scattered through the rain box. Each matrix is a thin box whose long
 * axis is aligned with its fall velocity, translated to a point in [0, 2r) × [0, h) × [0, 2r);
 * the vertex shader adds the fall and wraps everything around the camera.
 */
export const buildRainStreaks = (options: RainOptions = RAIN, random: () => number = Math.random) => {
    const { count, radius, height, speed, wind, thickness, length } = options;
    const matrices = new Float32Array(count * 16);

    // Long axis along the (downward) velocity; the streak is thin enough that the
    // cross-section axes need not be perfectly orthogonal to it.
    const [wx, wz] = wind;
    const norm = Math.hypot(wx, speed, wz);
    const axis = [wx / norm, -speed / norm, wz / norm];

    for (let i = 0; i < count; i++) {
        const o = i * 16;
        matrices[o + 0] = thickness;
        matrices[o + 4] = axis[0] * length;
        matrices[o + 5] = axis[1] * length;
        matrices[o + 6] = axis[2] * length;
        matrices[o + 10] = thickness;
        matrices[o + 12] = random() * 2 * radius;
        matrices[o + 13] = random() * height;
        matrices[o + 14] = random() * 2 * radius;
        matrices[o + 15] = 1;
    }
    return { matrices, count };
};

export type RainEmitterProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    options?: RainOptions;
};

export class RainEmitter extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private readonly total: number;
    private time = 0;

    constructor(props: RainEmitterProps) {
        super();
        const { scene, shaders, options = RAIN } = props;
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = 'rain';
        this.mesh.pickable = false;
        this.material = createShaderMaterial({
            name: 'rain',
            ...shaders.get('rain'),
            attributes: ['position', 'normal'],
            uniforms: [
                'view',
                'viewProjection',
                'cameraPosition',
                { name: 'time', type: 'f32' },
                {
                    name: 'rainBox',
                    type: 'vec4<f32>',
                    defaultValue: [options.radius, options.height, options.below, options.speed]
                },
                { name: 'rainWind', type: 'vec2<f32>', defaultValue: options.wind },
                { name: 'roofAt', type: 'vec4<f32>', defaultValue: [0, 0, 1, 0] },
                { name: 'roofSize', type: 'vec4<f32>', defaultValue: [0, 0, 0, 0] },
                ...STORM_UNIFORMS
            ]
        });
        this.mesh.material = this.material;

        const { matrices, count } = buildRainStreaks(options);
        this.total = count;
        setThinInstances(this.mesh, matrices, count);

        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    update = (dt: number, storm: StormState) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
        applyStorm(this.material, storm);
    };

    /** Keep it out from under a roof (none: it falls everywhere). */
    setRoof = (roof: Roof | undefined) => {
        const at = roof ? [...roof.at, ...roof.axis] : [0, 0, 1, 0];
        const size = roof ? [roof.along, roof.across, roof.top, 0] : [0, 0, 0, 0];
        setShaderUniform(this.material, 'roofAt', at);
        setShaderUniform(this.material, 'roofSize', size);
    };

    setActive = (active: boolean) => setThinInstanceCount(this.mesh, active ? this.total : 0);
}
