import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { createBox, createShaderMaterial, type Mesh, type SceneContext, type ShaderMaterial } from '@babylonjs/lite';
import { Cloud } from '#lib/engine/instancing/cloud';
import { translationToArray } from '#lib/engine/math/math';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { CITADEL, footprintUniforms, shelfHeight, shoreDistance } from '#lib/visit/city/metropolis/skyline/citadel';
import { applyStorm, STORM_UNIFORMS, type StormState } from './storm';

const SPRAY_COUNT = 6000;
const SPRAY_VOXEL_SIZE = 0.45;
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
const buildSprayEmitters = (count = SPRAY_COUNT, random: () => number = Math.random) => {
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
const SPLASH_SECONDS = 1.2;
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

/** Spray packed once and thrown by the GPU; a splash of ground-spray is packed anew where it comes. */
export type SprayCloudProps = { scene: SceneContext; mesh: Mesh; material: ShaderMaterial; spray: { matrices: Float32Array; colors: Float32Array; count: number } };

export class SprayCloud extends Cloud {
    constructor(props: SprayCloudProps) {
        super({ scene: props.scene, mesh: props.mesh, material: props.material, matrices: props.spray.matrices, count: props.spray.count, colours: props.spray.colors });
    }

    /** Throw it anew. */
    throwAgain = (spray: { matrices: Float32Array; colors: Float32Array; count: number }) => this.pack(spray.matrices, spray.count, spray.colors);

    /** A frame: its clock, and the storm it is thrown in. */
    update = (dt: number, storm: StormState) => {
        this.tick(dt);
        applyStorm(this.material, storm);
    };

    /** Draw none of it for now. */
    hide = () => this.showFirst(0);
}

const sprayMaterial = (shaders: ShaderLibrary, name: string, ground: number) =>
    createShaderMaterial({
        name,
        ...shaders.get('spray'),
        attributes: ['position', 'normal'],
        uniforms: [
            'view',
            'viewProjection',
            { name: 'time', type: 'f32' },
            { name: 'voxelSize', type: 'f32', defaultValue: SPRAY_VOXEL_SIZE },
            { name: 'ground', type: 'f32', defaultValue: ground },
            ...footprintUniforms(),
            ...STORM_UNIFORMS
        ]
    });

export class SprayEmitter extends Lifecycle {
    private readonly cloud: SprayCloud;
    /** The small pool of spray that is thrown where ground comes up out of the water. */
    private readonly ground: SprayCloud;
    private splashing = 0;
    private active = true;

    constructor(props: SprayEmitterProps) {
        super();
        const { scene, shaders } = props;
        const mesh = createBox(scene.surface.engine, { size: 1 });
        mesh.name = 'spray';
        this.cloud = this.own(new SprayCloud({ scene, mesh, material: sprayMaterial(shaders, 'spray', 0), spray: buildSprayEmitters() }));
        const groundMesh = createBox(scene.surface.engine, { size: 1 });
        groundMesh.name = 'spray-ground';
        // the shader is built for instanced drawing, so it needs instances before it is hidden
        this.ground = this.own(new SprayCloud({ scene, mesh: groundMesh, material: sprayMaterial(shaders, 'spray-ground', 1), spray: groundSpray([0, 0], 0) }));
        this.ground.hide();
    }

    /**
     * Throw spray where a stretch of ground came up at (x, z): `rise` 0 to 1, and `reduced` is
     * whether the visitor asked for less motion, which gets none.
     */
    splash = (at: [number, number], rise: number, reduced: boolean, random = Math.random) => {
        if (reduced || !this.active) return;
        this.ground.throwAgain(groundSpray(at, rise, random));
        this.splashing = SPLASH_SECONDS;
    };

    update = (dt: number, storm: StormState) => {
        this.cloud.update(dt, storm);
        this.ground.update(dt, storm);
        if (this.splashing > 0) {
            this.splashing -= dt;
            if (this.splashing <= 0) this.ground.hide();
        }
    };

    setActive = (active: boolean) => {
        this.active = active;
        this.cloud.setActive(active);
        if (!active) this.ground.hide();
    };
}
