/**
 * The rock every ward stands on, and the shoreline it gives the water: pure shapes (a height
 * for each column, drawn on the sea's 1-unit grid) and the manager that draws them with the
 * `monolith` shader. The structures themselves are the living lattice (`spires.ts`).
 */
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { LoadableMachine, LoadWork } from '#lib/core/machine/loadable';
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
    type ShaderMaterial,
    type ShaderUniformDecl
} from '@babylonjs/lite';
import { applySpots, spotUniforms, type Spot } from '#lib/engine/effects/light/spotlights';
import { translationToArray, type Vec3Tuple } from '#lib/engine/math/math';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { breathe } from '#lib/core/data/time';
import { applyDoorLight, doorLightUniforms, type DoorLight } from '#lib/visit/city/metropolis/build/door-light';
import { towerEye } from './spires';
import { MEGALITH, PLACES } from '#lib/visit/city/metropolis/nav/plan';
import { applyStorm, STORM_UNIFORMS, type StormState } from '#lib/visit/city/metropolis/weather/storm';

/** Wards that stand on rock: all of them, the harbour's being only a quay. */
const STANDING = PLACES;

export const CITADEL = {
    /** The ground each structure stands on, as circles. At most `SHORES`. */
    footprint: STANDING.map(({ centre, id }) => ({
        x: centre[0],
        z: centre[2],
        radius: id === 'tower' ? 58 : id === 'harbour' ? 30 : MEGALITH.shore
    })),
    /**
     * The rock everything grows from: level around each structure, then falling in broken
     * steps into the sea.
     */
    shelf: { top: 5, terrace: 2.5, fall: 0.85, foot: -6, reach: 20 }
} as const;

/** Footings the shaders know of: `shore0..shore{SHORES-1}`. Mirrors the `monolith` chunk. */
export const SHORES = 10;

const C = CITADEL;
const clampUnit = (v: number) => Math.min(1, Math.max(0, v));

/** Signed distance on the ground plane to the footings. Mirrors WGSL. */
export const shoreDistance = (x: number, z: number) => Math.min(...C.footprint.map((f) => Math.hypot(x - f.x, z - f.z) - f.radius));

/** Height of the top block of the rock in the column at (x, z), if any rock is there. */
export const shelfHeight = (x: number, z: number): number | undefined => {
    const { top, terrace, fall, foot, reach } = C.shelf;
    const d = shoreDistance(x, z);
    if (d > reach) return undefined;
    // uneven edges, but dead level around the footings
    const rough = (Math.sin(x * 0.53 + z * 0.21) + Math.sin(z * 0.47 - x * 0.31)) * 1.3;
    const drawn = d + rough * clampUnit(d / 5);
    const height = top - Math.max(0, drawn - terrace) * fall;
    const level = Math.min(top, Math.floor(height + 1e-6));
    return level >= foot ? level : undefined;
};

/** The visible blocks of the rock around one footing, skipping what is inside a structure. */
const shelfAround = (f: (typeof C.footprint)[number]): Vec3Tuple[] => {
    const { foot } = C.shelf;
    const voxels: Vec3Tuple[] = [];
    const level = (x: number, z: number) => shelfHeight(x, z) ?? foot - 1;
    const span = Math.ceil(f.radius + C.shelf.reach);
    for (let x = Math.floor(f.x) - span; x <= Math.floor(f.x) + span; x++) {
        for (let z = Math.floor(f.z) - span; z <= Math.floor(f.z) + span; z++) {
            // a column belongs to the footing nearest it, so overlaps are drawn once
            const nearest = C.footprint.reduce((best, g) => (Math.hypot(x - g.x, z - g.z) - g.radius < Math.hypot(x - best.x, z - best.z) - best.radius ? g : best), f);
            if (nearest !== f) continue;
            const top = shelfHeight(x, z);
            if (top === undefined) continue;
            const lowest = Math.min(level(x + 1, z), level(x - 1, z), level(x, z + 1), level(x, z - 1));
            for (let y = Math.max(foot, Math.min(top, lowest + 1)); y <= top; y++) {
                voxels.push([x, y, z]);
            }
        }
    }
    return voxels;
};

/**
 * Voxelise the rock every ward stands on into translation matrices. It stops to let the page
 * paint between pieces.
 */
export const buildCitadelVoxels = async () => {
    const voxels: Vec3Tuple[] = [];
    for (const f of C.footprint) {
        voxels.push(...shelfAround(f));
        await breathe();
    }
    const matrices = new Float32Array(voxels.length * 16);
    voxels.forEach(([x, y, z], i) => translationToArray(x, y, z, matrices, i * 16));
    return { matrices, count: voxels.length };
};

/** The rock's stone, built once: a state's `needs` (`app/game/loading.ts`) starts it; the realm takes the value. */
class CitadelStoneWork extends LoadWork<ReturnType<typeof buildCitadelVoxels>> {
    readonly id = 'citadel-stone';
    run = buildCitadelVoxels;
}

// eslint-disable-next-line no-restricted-syntax -- one loadable for the page's life
export const CITADEL_STONE = new LoadableMachine({ work: new CitadelStoneWork() });

// ─── Sea interaction ──────────────────────────────────────────────────────────

/** Custom uniforms required by the `monolith` WGSL chunk: where the footings are. */
export const footprintUniforms = (): ShaderUniformDecl[] =>
    Array.from({ length: SHORES }, (_, i): ShaderUniformDecl => {
        const f = C.footprint[i];
        return {
            name: `shore${i}`,
            type: 'vec4<f32>',
            // an unused slot is a footing far away, so it never reaches anything
            defaultValue: f ? [f.x, f.z, f.radius, 0] : [1e6, 1e6, 1, 0]
        };
    });

// ─── Rendering ────────────────────────────────────────────────────────────────

export type CitadelProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    voxels: { matrices: Float32Array; count: number };
};

export class Citadel extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private readonly total: number;
    private time = 0;

    /** Built from the voxels of `buildCitadelVoxels`, which the page waits for apart. */
    constructor(props: CitadelProps) {
        super();
        const { scene, shaders, voxels } = props;
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = 'citadel';
        const eye = towerEye();
        this.material = createShaderMaterial({
            name: 'citadel',
            ...shaders.get('monolith'),
            attributes: ['position', 'normal'],
            uniforms: [
                'view',
                'viewProjection',
                'cameraPosition',
                { name: 'time', type: 'f32' },
                { name: 'chaos', type: 'f32', defaultValue: 0 },
                { name: 'chaosPush', type: 'f32', defaultValue: 0 },
                { name: 'chaosFocus', type: 'vec3<f32>', defaultValue: [0, 0, 0] },
                {
                    name: 'rose',
                    type: 'vec4<f32>',
                    defaultValue: [eye.x, eye.y, eye.z, eye.radius]
                },
                { name: 'necro', type: 'f32', defaultValue: 1 },
                { name: 'eyeLid', type: 'f32', defaultValue: 1 },
                { name: 'eyeStare', type: 'f32', defaultValue: 0 },
                { name: 'eyeAim', type: 'vec2<f32>', defaultValue: [0, 0] },
                { name: 'eyeFocus', type: 'f32', defaultValue: 0 },
                ...footprintUniforms(),
                ...spotUniforms(),
                ...doorLightUniforms(),
                ...STORM_UNIFORMS
            ]
        });
        this.mesh.material = this.material;

        const { matrices, count } = voxels;
        this.total = count;
        setThinInstances(this.mesh, matrices, count);

        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    get count() {
        return this.total;
    }

    setActive = (active: boolean) => setThinInstanceCount(this.mesh, active ? this.total : 0);

    /** Whether the necropolis's red is on the rock and tower (1), or the metropolis's plain stone (0). */
    setNecropolis = (on: boolean) => setShaderFloat(this.material, 'necro', on ? 1 : 0);

    /** Open (0..1) the rose-window eye and fix (0..1) its gaze on the viewer. */
    setEye = (lid: number, stare: number) => {
        setShaderFloat(this.material, 'eyeLid', lid);
        setShaderFloat(this.material, 'eyeStare', stare);
    };

    /** Turn the iris toward `at` (rose radii across and up), by `focus` (0..1) of the way. */
    setAim = (at: [number, number], focus: number) => {
        setShaderUniform(this.material, 'eyeAim', at);
        setShaderFloat(this.material, 'eyeFocus', focus);
    };

    /** How far the sea (or rock) is flown apart (0 whole, 1 gone), round `focus`. */
    setChaos = (amount: number, focus: readonly number[], push = 0) => {
        setShaderFloat(this.material, 'chaos', amount);
        setShaderFloat(this.material, 'chaosPush', push);
        setShaderUniform(this.material, 'chaosFocus', [...focus]);
    };

    /** What the lit places are casting onto the water and the rock. */
    setLight = (light: DoorLight) => applyDoorLight(this.material, light);

    update = (dt: number, storm: StormState) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
        applyStorm(this.material, storm);
    };

    /** Searchlights falling on it this frame. */
    setSpots = (spots: readonly Spot[]) => applySpots(this.material, spots);
}
