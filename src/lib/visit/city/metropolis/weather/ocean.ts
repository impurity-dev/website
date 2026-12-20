import { applySpots, spotUniforms, type Spot } from '#lib/engine/effects/light/spotlights';
import {
    addToScene,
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
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { composeToArray } from '#lib/engine/math/math';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { VoxelFactory } from '#lib/engine/voxels/lattice/factory';
import { footprintUniforms } from '#lib/visit/city/metropolis/skyline/citadel';
import { applyDoorLight, doorLightUniforms, type DoorLight } from '#lib/visit/city/metropolis/build/door-light';
import { applyStorm, STORM_UNIFORMS, type StormState } from './storm';
import { applyTurn, turnUniforms, type Turn } from '#lib/engine/effects/turn';

export type OceanProps = {
    scene: SceneContext;
    size: number;
    spacing: number;
    voxelManager: VoxelFactory;
    shaders: ShaderLibrary;
};

/** A patch of the sea not drawn: its middle, which way it runs, and half its size along and across. */
export type Hole = {
    at: readonly number[];
    axis: readonly [number, number];
    along: number;
    across: number;
};

/**
 * Translation matrices for a `(2 * size)²` grid of voxels on the XZ plane,
 * covering `[-size, size)` cells on each axis, `spacing` units apart.
 */
const buildOceanGrid = (size: number, spacing: number) => {
    const side = Math.max(0, 2 * size);
    const count = side * side;
    const matrices = new Float32Array(count * 16);
    let i = 0;
    // each cell is a cube `spacing` wide, its top at the same level whatever the spacing
    for (let x = -size; x < size; x++) {
        for (let z = -size; z < size; z++) {
            composeToArray([spacing, spacing, spacing], [0, 0, 0, 1], [x * spacing, -(spacing - 1) / 2, z * spacing], matrices, i++ * 16);
        }
    }
    return { matrices, count };
};

/** How much wider the apron's voxels are than the inner sea's. */
export const APRON_SCALE = 2;
/** Apron voxels are this tall (tops level with the rest) so wave steps show no gaps. */
const APRON_DEPTH = 7;

/**
 * Past the apron, a skirt of very wide voxels: each this many apron voxels across, out to
 * `reach` times the apron's reach. The train comes in from far beyond the city, in thin air.
 */
const SKIRT = { scale: 10, reach: 4 } as const;
/** Skirt voxels are deeper still: their neighbours stand further apart in the swell. */
const SKIRT_DEPTH = 14;

/**
 * The inner grid, a ring of wider voxels out to `APRON_SCALE` times its reach, and the skirt
 * round that, so the sea runs on until the fog has swallowed it. `size` must divide by
 * `APRON_SCALE`.
 */
export const buildOcean = (size: number, spacing: number) => {
    const inner = buildOceanGrid(size, spacing);
    const apron: number[] = [];
    const wide = spacing * APRON_SCALE;
    const hole = size / APRON_SCALE;
    // Offset so apron voxels tile edge to edge with the inner grid.
    const centre = (cell: number) => cell * wide + (wide - spacing) / 2;
    for (let x = -size; x < size; x++) {
        for (let z = -size; z < size; z++) {
            if (x >= -hole && x < hole && z >= -hole && z < hole) continue;
            apron.push(centre(x), centre(z));
        }
    }

    const skirt: number[] = [];
    const huge = wide * SKIRT.scale;
    // where the apron ends, in skirt cells (an apron narrower than one is covered by it)
    const within = Math.floor((size * wide) / huge);
    const out = within * SKIRT.reach;
    const middle = (cell: number) => cell * huge + (huge - spacing) / 2;
    for (let x = -out; x < out; x++) {
        for (let z = -out; z < out; z++) {
            if (x >= -within && x < within && z >= -within && z < within) continue;
            skirt.push(middle(x), middle(z));
        }
    }

    const count = inner.count + apron.length / 2 + skirt.length / 2;
    const matrices = new Float32Array(count * 16);
    matrices.set(inner.matrices);
    for (let i = 0; i < apron.length / 2; i++) {
        composeToArray(
            [APRON_SCALE * spacing, APRON_DEPTH, APRON_SCALE * spacing],
            [0, 0, 0, 1],
            [apron[i * 2], -(APRON_DEPTH - 1) / 2, apron[i * 2 + 1]],
            matrices,
            (inner.count + i) * 16
        );
    }
    for (let i = 0; i < skirt.length / 2; i++) {
        composeToArray([huge, SKIRT_DEPTH, huge], [0, 0, 0, 1], [skirt[i * 2], -(SKIRT_DEPTH - 1) / 2, skirt[i * 2 + 1]], matrices, (inner.count + apron.length / 2 + i) * 16);
    }
    return { matrices, count };
};

export class Ocean extends Lifecycle {
    private readonly voxel: Mesh;
    private readonly shader: ShaderMaterial;
    private readonly total: number;
    private time: number = 0;

    constructor(props: OceanProps) {
        super();
        const { scene, size, spacing, voxelManager, shaders } = props;
        this.voxel = voxelManager.getVoxel('ocean');
        this.shader = createShaderMaterial({
            name: 'ocean',
            ...shaders.get('ocean'),
            attributes: ['position', 'normal'],
            uniforms: [
                'view',
                'viewProjection',
                'cameraPosition',
                { name: 'time', type: 'f32' },
                { name: 'chaos', type: 'f32', defaultValue: 0 },
                { name: 'chaosPush', type: 'f32', defaultValue: 0 },
                { name: 'chaosFocus', type: 'vec3<f32>', defaultValue: [0, 0, 0] },
                ...footprintUniforms(),
                ...spotUniforms(),
                ...doorLightUniforms(),
                ...STORM_UNIFORMS,
                ...turnUniforms(),
                // a patch where no sea is drawn, under a district that stands over the dark: its
                // middle (x, z) and half its size along and across it; then which way it runs, and on
                { name: 'hole', type: 'vec4<f32>', defaultValue: [0, 0, 0, 0] },
                { name: 'holeAxis', type: 'vec4<f32>', defaultValue: [1, 0, 0, 0] }
            ],
            backFaceCulling: true
        });
        this.voxel.material = this.shader;

        const { matrices, count } = buildOcean(size, spacing);
        this.total = count;
        setThinInstances(this.voxel, matrices, count);

        addToScene(scene, this.voxel);
        this.ownSubscriber(() => removeFromScene(scene, this.voxel));
    }

    /** What the doors and the eye are casting onto the water. */
    /** How far the sea (or rock) is flown apart (0 whole, 1 gone), round `focus`. */
    setChaos = (amount: number, focus: readonly number[], push = 0) => {
        setShaderFloat(this.shader, 'chaos', amount);
        setShaderFloat(this.shader, 'chaosPush', push);
        setShaderUniform(this.shader, 'chaosFocus', [...focus]);
    };

    setLight = (light: DoorLight) => applyDoorLight(this.shader, light);

    update = (dt: number, storm: StormState) => {
        this.time += dt;
        setShaderFloat(this.shader, 'time', this.time);
        applyStorm(this.shader, storm);
    };

    /** Where no sea is drawn, under a district that stands over the dark (none: the sea everywhere). */
    setHole = (hole: Hole | undefined) => {
        setShaderUniform(this.shader, 'hole', hole ? [hole.at[0], hole.at[2], hole.along, hole.across] : [0, 0, 0, 0]);
        setShaderUniform(this.shader, 'holeAxis', hole ? [...hole.axis, 1, 0] : [1, 0, 0, 0]);
    };

    /** How far the world has turned (`engine/effects/turn.ts`). */
    setTurn = (turn: Turn) => applyTurn(this.shader, turn);

    setActive = (active: boolean) => setThinInstanceCount(this.voxel, active ? this.total : 0);

    /** Searchlights falling on it this frame. */
    setSpots = (spots: readonly Spot[]) => applySpots(this.shader, spots);
}
