/**
 * A plume of steam: soft puffs that rise from a point, drift, swell and fade, over and over.
 * Not voxels (they are for the world): each puff is a flat soft disc turned to the eyes, laid
 * over what is behind it. The shader moves every puff; this only says where and how.
 */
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
import type { Vec3Tuple } from '#lib/engine/math/math';

export type SteamOptions = {
    /** Where it rises from. */
    at: Vec3Tuple;
    /** Which way it drifts (world x, z, units a second). */
    drift: [number, number];
    /** How many puffs, how long each lives, how high it rises, and how big it grows. */
    puffs: number;
    life: number;
    rise: number;
    size: number;
    /** How much of what is behind each puff hides, at its thickest. */
    strength: number;
};

/**
 * The puffs' seeds: each its own moment in the cycle, way of spreading and size, carried in
 * the matrix's translation (the shader reads them, never draws them there).
 */
export const steamSeeds = (count: number, random: () => number = Math.random) => {
    const matrices = new Float32Array(count * 16);
    for (let i = 0; i < count; i++) {
        const o = i * 16;
        matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], o);
        // evenly through the cycle, so the plume never comes in bursts
        matrices.set([(i + random() * 0.5) / count, random(), random(), 1], o + 12);
    }
    return { matrices, count };
};

export type SteamEmitterProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    name: string;
    options: SteamOptions;
};

export class SteamEmitter extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private readonly total: number;
    private time = 0;
    private readonly options: SteamOptions;

    constructor(props: SteamEmitterProps) {
        super();
        const { scene, shaders, name, options } = props;
        this.options = options;
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = name;
        this.mesh.pickable = false;
        // after everything solid, so it can be laid over it
        this.mesh.renderOrder = 200;
        this.material = createShaderMaterial({
            name,
            ...shaders.get('steam'),
            attributes: ['position', 'normal'],
            uniforms: [
                'view',
                'viewProjection',
                { name: 'time', type: 'f32' },
                { name: 'steamAt', type: 'vec3<f32>', defaultValue: options.at },
                { name: 'steamDrift', type: 'vec2<f32>', defaultValue: options.drift },
                {
                    name: 'steamShape',
                    type: 'vec4<f32>',
                    defaultValue: [options.life, options.rise, options.size, options.strength]
                }
            ],
            needAlphaBlending: true,
            blendMode: 'alpha',
            depthWrite: false,
            backFaceCulling: false
        });
        this.mesh.material = this.material;
        const { matrices, count } = steamSeeds(options.puffs);
        this.total = count;
        setThinInstances(this.mesh, matrices, count);
        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    update = (dt: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
    };

    /** Move where it rises from, and how thick it is (a whiff that follows the eyes, and fades). */
    place = (at: Vec3Tuple, strength = this.options.strength) => {
        setShaderUniform(this.material, 'steamAt', at);
        setShaderUniform(this.material, 'steamShape', [this.options.life, this.options.rise, this.options.size, strength]);
    };

    setActive = (active: boolean) => setThinInstanceCount(this.mesh, active ? this.total : 0);
}
