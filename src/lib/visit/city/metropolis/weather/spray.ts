import { Lifecycle } from '#lib/core/lifecycle';
import {
    addToScene,
    createBox,
    createShaderMaterial,
    removeFromScene,
    setShaderFloat,
    setThinInstanceColors,
    setThinInstanceCount,
    setThinInstances,
    type Mesh,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import { translationToArray } from '#lib/engine/shared/math';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { CITADEL, footprintUniforms, shelfHeight, shoreDistance } from '#lib/visit/city/metropolis/skyline/citadel';
import { applyStorm, STORM_UNIFORMS, type StormState } from './storm';

export const SPRAY_COUNT = 6000;
export const SPRAY_VOXEL_SIZE = 0.45;
/** Rock height the sea has to reach to break here. */
const BREAK_HEIGHT = 1;

/**
 * Where the surf breaks going out from footing `f` along `angle`, if it does before
 * running into another footing's rock.
 */
const waterline = (f: (typeof CITADEL.footprint)[number], angle: number) => {
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    for (let r = f.radius + 0.5; r < f.radius + CITADEL.shelf.reach; r += 0.5) {
        const x = f.x + dx * r;
        const z = f.z + dz * r;
        if (shoreDistance(x, z) <= 0) return undefined;
        if ((shelfHeight(Math.round(x), Math.round(z)) ?? -Infinity) <= BREAK_HEIGHT) return [x, z];
    }
    return undefined;
};

/**
 * Fixed spray emitters where the sea meets the rock. The GPU animates them;
 * the CPU only decides where each one lives and its per-particle parameters, packed into
 * the instance colour stream as (outward normal x, outward normal z, seed, speed lane).
 */
export const buildSprayEmitters = (count = SPRAY_COUNT, random: () => number = Math.random) => {
    const matrices = new Float32Array(count * 16);
    const colors = new Float32Array(count * 4);
    const { footprint } = CITADEL;
    for (let i = 0; i < count;) {
        const f = footprint[Math.floor(random() * footprint.length) % footprint.length];
        const angle = random() * Math.PI * 2;
        const at = waterline(f, angle);
        if (!at) continue;
        translationToArray(at[0], 0, at[1], matrices, i * 16);
        colors.set([Math.cos(angle), Math.sin(angle), random(), random()], i * 4);
        i++;
    }
    return { matrices, colors, count };
};

/** Seconds a splash of ground-spray is thrown for, and how many voxels it has. */
export const SPLASH_SECONDS = 1.2;
export const SPLASH_COUNT = 90;

/** Emitters for one splash at (x, z): more the higher the ground has come. Pure. */
export const groundSpray = (at: [number, number], rise: number, random: () => number = Math.random) => {
    const count = Math.round(SPLASH_COUNT * (0.4 + 0.6 * Math.min(1, Math.max(0, rise))));
    const matrices = new Float32Array(count * 16);
    const colors = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
        const angle = random() * Math.PI * 2;
        translationToArray(at[0] + (random() - 0.5) * 3, 0, at[1] + (random() - 0.5) * 3, matrices, i * 16);
        colors.set([Math.cos(angle), Math.sin(angle), random(), random()], i * 4);
    }
    return { matrices, colors, count };
};

export type SprayEmitterProps = { scene: SceneContext; shaders: ShaderLibrary };

export class SprayEmitter extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private readonly total: number;
    private time = 0;

    constructor(props: SprayEmitterProps) {
        super();
        const { scene, shaders } = props;
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = 'spray';
        this.mesh.pickable = false;
        this.material = createShaderMaterial({
            name: 'spray',
            ...shaders.get('spray'),
            attributes: ['position', 'normal'],
            uniforms: [
                'view',
                'viewProjection',
                { name: 'time', type: 'f32' },
                { name: 'voxelSize', type: 'f32', defaultValue: SPRAY_VOXEL_SIZE },
                { name: 'ground', type: 'f32', defaultValue: 0 },
                ...footprintUniforms(),
                ...STORM_UNIFORMS
            ]
        });
        this.mesh.material = this.material;
        this.ground = this.makeGround(scene, shaders);

        const { matrices, colors, count } = buildSprayEmitters();
        this.total = count;
        setThinInstances(this.mesh, matrices, count);
        setThinInstanceColors(this.mesh, colors);

        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    /** The small pool of spray that is thrown where ground comes up out of the water. */
    private readonly ground: { mesh: Mesh; material: ShaderMaterial };
    private splashing = 0;
    private active = true;

    private makeGround = (scene: SceneContext, shaders: ShaderLibrary) => {
        const mesh = createBox(scene.surface.engine, { size: 1 });
        mesh.name = 'spray-ground';
        mesh.pickable = false;
        const material = createShaderMaterial({
            name: 'spray-ground',
            ...shaders.get('spray'),
            attributes: ['position', 'normal'],
            uniforms: [
                'view',
                'viewProjection',
                { name: 'time', type: 'f32' },
                { name: 'voxelSize', type: 'f32', defaultValue: SPRAY_VOXEL_SIZE },
                { name: 'ground', type: 'f32', defaultValue: 1 },
                ...footprintUniforms(),
                ...STORM_UNIFORMS
            ]
        });
        mesh.material = material;
        // the shader is built for instanced drawing, so it needs instances before it is hidden
        const seed = groundSpray([0, 0], 0);
        setThinInstances(mesh, seed.matrices, seed.count);
        setThinInstanceColors(mesh, seed.colors);
        setThinInstanceCount(mesh, 0);
        addToScene(scene, mesh);
        this.ownSubscriber(() => removeFromScene(scene, mesh));
        return { mesh, material };
    };

    /**
     * Throw spray where a stretch of ground came up at (x, z): `rise` 0 to 1, and `reduced` is
     * whether the visitor asked for less motion, which gets none.
     */
    splash = (at: [number, number], rise: number, reduced: boolean, random = Math.random) => {
        if (reduced || !this.active) return;
        const { matrices, colors, count } = groundSpray(at, rise, random);
        setThinInstances(this.ground.mesh, matrices, count);
        setThinInstanceColors(this.ground.mesh, colors);
        this.splashing = SPLASH_SECONDS;
    };

    update = (dt: number, storm: StormState) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
        applyStorm(this.material, storm);
        setShaderFloat(this.ground.material, 'time', this.time);
        applyStorm(this.ground.material, storm);
        if (this.splashing > 0) {
            this.splashing -= dt;
            if (this.splashing <= 0) setThinInstanceCount(this.ground.mesh, 0);
        }
    };

    setActive = (active: boolean) => {
        this.active = active;
        setThinInstanceCount(this.mesh, active ? this.total : 0);
        if (!active) setThinInstanceCount(this.ground.mesh, 0);
    };
}
