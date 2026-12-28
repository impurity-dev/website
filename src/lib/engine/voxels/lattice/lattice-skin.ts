import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import {
    addToScene,
    createShaderMaterial,
    createStorageBuffer,
    removeFromScene,
    setShaderFloat,
    setShaderStorageBuffer,
    setShaderUniform,
    setThinInstanceCount,
    setThinInstances,
    updateStorageBuffer,
    type EngineContext,
    type Mesh,
    type StorageBuffer,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import { applyBuild, buildUniforms, type BuildShape } from '#lib/engine/effects/build';
import { applyTurn, turnUniforms, type Turn } from '#lib/engine/effects/turn';
import { applySpots, spotUniforms, type Spot } from '#lib/engine/effects/light/spotlights';
import { packLamps } from '#lib/engine/effects/light/lamps';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { packCells, type Cell } from './lattice';
import type { VoxelFactory } from './factory';

/** A train this far along is no train at all (the shader hides it). */
const NO_TRAIN = 1e6;
/** No train laying the way: everything is there (under `FRONT_NONE` in the `ahead` chunk). */
const NO_FRONT = -1e6;

/** The portal colours a skin can carry: `tint0..tint4`, each a colour and how reached for it is. */
const TINTS = 5;

export type LatticeSkinProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    voxelManager: VoxelFactory;
    cells: readonly Cell[] | { matrices: Float32Array; count: number };
    accent: Rgb;
    name?: string;
    /** How far the far end of a structure drifts, in world units. */
    sway?: number;
    /** 0..1: how completely the far end gives itself to the fog. */
    lost?: number;
    /** The height at which a structure is wholly given to the fog. */
    ceiling?: number;
    /** Which shader dresses the cells. */
    shader?: 'lattice' | 'pods' | 'place' | 'town';
    /** How many things with a state of their own (a vec4 each, read by the shader as `podState`). */
    states?: number;
    /** The most cells `setCells` may put in, for a skin whose cells change. */
    room?: number;
    /** Its light while the world is still calm (clean cyan unless said). */
    calm?: Rgb;
};

/**
 * Every cell that wears one skin, drawn as a single thin-instanced mesh: however many
 * spires and tendrils there are, they are one draw call. The shader moves them (see
 * `lattice.vertex.wgsl`); this only holds the cells and the few knobs the skin has.
 */
export class LatticeSkin extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private readonly total: number;
    private shown = 0;
    private room = 0;
    private visible = true;
    private time = 0;
    private engine: EngineContext | undefined;
    private stateBuffer: StorageBuffer | undefined;
    private lampBuffer: StorageBuffer | undefined;
    private readonly lampData = packLamps([]);

    constructor(props: LatticeSkinProps) {
        super();
        const { scene, shaders, voxelManager, cells, accent, name = 'lattice', sway = 14, lost = 1, ceiling = 290, shader = 'lattice', states = 0, room = 0, calm } = props;
        this.mesh = voxelManager.getVoxel(name);
        this.material = createShaderMaterial({
            name,
            ...shaders.get(shader),
            attributes: ['position', 'normal'],
            storageBuffers: [
                ...(states ? [{ name: 'podState', type: 'array<vec4<f32>>' } as const] : []),
                ...(shader === 'town' ? [{ name: 'lampLights', type: 'array<vec4<f32>>' } as const] : [])
            ],
            uniforms: [
                'view',
                'viewProjection',
                'cameraPosition',
                { name: 'time', type: 'f32' },
                { name: 'sway', type: 'f32', defaultValue: sway },
                { name: 'lost', type: 'f32', defaultValue: lost },
                { name: 'power', type: 'f32', defaultValue: 1 },
                { name: 'chaos', type: 'f32', defaultValue: 0 },
                { name: 'chaosPush', type: 'f32', defaultValue: 0 },
                // how hard the hunt closes (0..1): the tendrils brighten along their length, in light only
                { name: 'menace', type: 'f32', defaultValue: 0 },
                { name: 'chaosFocus', type: 'vec3<f32>', defaultValue: [0, 0, 0] },
                { name: 'ceiling', type: 'f32', defaultValue: ceiling },
                { name: 'accent', type: 'vec4<f32>', defaultValue: [...accent, 1] },
                ...Array.from({ length: TINTS }, (_, i) => ({
                    name: `tint${i}`,
                    type: 'vec4<f32>' as const,
                    defaultValue: [0, 0, 0, 0]
                })),
                ...turnUniforms(calm),
                ...buildUniforms(),
                // where the street's train is along its rail (none: far out of the way)
                { name: 'train', type: 'f32', defaultValue: NO_TRAIN },
                // what has happened to the street: doors shut and the camera turned (0 to 1), and
                // seconds since the city came alive and since the shutter gave way (-1: not yet)
                { name: 'marks', type: 'vec4<f32>', defaultValue: [0, 0, -1, -1] },
                // seconds since each stretch of the street began to fall away (-1: not yet)
                { name: 'fall', type: 'vec4<f32>', defaultValue: [-1, -1, -1, -1] },
                // seconds since the city's lash came out (-1: not yet), how far the train's doors are
                // open, and how big the thing thrown at you is (0: none)
                { name: 'strike', type: 'vec4<f32>', defaultValue: [-1, 0, 0, 0] },
                // where the lash is carried to, and the thrown thing (x, y, z in the world; its turn)
                { name: 'lashAt', type: 'vec4<f32>', defaultValue: [0, 0, 0, 0] },
                { name: 'hurl', type: 'vec4<f32>', defaultValue: [0, 0, 0, 0] },
                // the green portal: seconds since it began to open (-1: not), and its middle; its light
                // on everything round it (x, y, z, and how strong)
                { name: 'rift', type: 'vec4<f32>', defaultValue: [-1, 0, 0, 0] },
                { name: 'glow', type: 'vec4<f32>', defaultValue: [0, 0, 0, 0] },
                // the chase's wreck: seconds since the arches gave way (-1: not yet), how far the
                // train's front car has come down (radians), and where it hangs from (along `u`, and up)
                { name: 'wreck', type: 'vec4<f32>', defaultValue: [-1, 0, 0, 0] },
                // the front car sliding back off its coupling: how far it is carried (along `u`, and
                // up), and seconds since its roof broke under you (-1: not yet)
                { name: 'slid', type: 'vec4<f32>', defaultValue: [0, 0, -1, 0] },
                // the quarter's pit: seconds since its ground began to go, and the ledge left along
                // the arches (-1: not yet)
                { name: 'pit', type: 'vec4<f32>', defaultValue: [-1, -1, 0, 0] },
                // how far along the street's line the train is, while the way is laid ahead of it
                { name: 'front', type: 'f32', defaultValue: NO_FRONT },
                // riding through a tunnel: how lit you are by the lamps going by (-1: not in one)
                { name: 'tunnel', type: 'f32', defaultValue: -1 },
                // whether the picture of it tears now and then as the city breaks (0 or 1)
                { name: 'tear', type: 'f32', defaultValue: 0 },
                // whether the mouths in it bite (0 or 1)
                { name: 'gnash', type: 'f32', defaultValue: 1 },
                // which of the mouths in it burst out last, and seconds since
                { name: 'burst', type: 'vec4<f32>', defaultValue: [0, 0, 0, 0] },
                // how much of the moon and sky this skin gives up, its own lamps lighting it instead
                { name: 'dim', type: 'f32', defaultValue: 0 },
                { name: 'clear', type: 'f32', defaultValue: 0 },
                // the street's line: where it begins (x, z) and which way it runs (x, z)
                { name: 'streetLine', type: 'vec4<f32>', defaultValue: [0, 0, 1, 0] },
                // searchlights find the places, not (yet) the city's own cells
                ...(shader === 'place' ? spotUniforms() : [])
            ],
            backFaceCulling: true
        });
        this.mesh.material = this.material;
        if (states) {
            this.engine = scene.surface.engine;
            this.stateBuffer = createStorageBuffer(this.engine, new Float32Array(states * 4), `${name}-state`);
            setShaderStorageBuffer(this.material, 'podState', this.stateBuffer);
        }
        if (shader === 'town') {
            this.engine = scene.surface.engine;
            this.lampBuffer = createStorageBuffer(this.engine, this.lampData, `${name}-lamps`);
            setShaderStorageBuffer(this.material, 'lampLights', this.lampBuffer);
        }
        const { matrices, count } = 'matrices' in cells ? cells : packCells(cells);
        this.total = count;
        this.shown = count;
        this.room = Math.max(count, room);
        setThinInstances(this.mesh, matrices, count);
        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    get count() {
        return this.total;
    }

    /** The same cells moved: their matrices again, as many as before (nothing while undrawn). */
    setPacked = (matrices: Float32Array) => {
        if (this.visible) setThinInstances(this.mesh, matrices, this.shown);
    };

    /**
     * Put other cells in the skin, up to as many as it was made with room for: for a few things
     * that move about, moved by the page rather than the shader.
     */
    setCells = (cells: readonly Cell[], size?: number) => {
        const { matrices, count } = packCells(cells, size);
        this.shown = Math.min(count, this.room);
        setThinInstances(this.mesh, matrices, this.shown);
        if (this.visible) setThinInstanceCount(this.mesh, this.shown);
    };

    /** What each thing is doing, a vec4 each (see `pods.fragment.wgsl`). */
    setStates = (states: Float32Array) => {
        if (this.engine && this.stateBuffer) updateStorageBuffer(this.engine, this.stateBuffer, states);
    };

    /** Under a roof, out of the weather: 1 takes the fog, the mist and the banks off it. */
    setIndoors = (indoors: number) => setShaderFloat(this.material, 'clear', indoors);

    /** Its own lamps this frame, and how much of the night's light it gives up for them. */
    setLamps = (lamps: readonly Spot[], dim: number) => {
        setShaderFloat(this.material, 'dim', dim);
        if (this.engine && this.lampBuffer) updateStorageBuffer(this.engine, this.lampBuffer, packLamps(lamps, this.lampData));
    };

    /** Searchlights falling on it this frame (only the `place` shader looks for them). */
    setSpots = (spots: readonly Spot[]) => applySpots(this.material, spots);

    /** Colour and focus (0..1) of each portal, by the portal's number. */
    setTints = (tints: readonly [number, number, number, number][]) => tints.slice(0, TINTS).forEach((t, i) => setShaderUniform(this.material, `tint${i}`, t));

    /** How far the skin is undone (0 whole, 1 gone), carried round `focus`. */
    setChaos = (amount: number, focus: Vec3Tuple, push = 0) => {
        setShaderFloat(this.material, 'chaos', amount);
        setShaderFloat(this.material, 'chaosPush', push);
        setShaderUniform(this.material, 'chaosFocus', focus);
    };

    /** How far into the build round `focus` (seconds), or `BUILT` once it is whole. */
    setBuild = (elapsed: number, focus: Vec3Tuple, shape?: BuildShape) => applyBuild(this.material, elapsed, focus, shape);

    /** Where a train among its cubes is along its rail, or (with nothing) that there is none. */
    setTrain = (offset: number | undefined) => setShaderFloat(this.material, 'train', offset ?? NO_TRAIN);

    /** How bright the skin's ways are (1 whole, near 0 out): a street with an end gone, a bridge cut. */
    /**
     * What has happened to the street: its doors shut and its camera turned to you (0 to 1),
     * seconds since the city came alive and since the shutter gave way, since each stretch began
     * to fall away (-1: not yet), and the street's line.
     */
    setMarks = ([shut, watched, alive, shutter]: readonly number[], fall: readonly number[], line: readonly number[]) => {
        setShaderUniform(this.material, 'marks', [shut, watched, alive, shutter]);
        setShaderUniform(this.material, 'fall', [...fall]);
        setShaderUniform(this.material, 'streetLine', [...line]);
    };

    /**
     * What the city does to you: its lash (seconds since it came out, -1: not, and where in the
     * world it is carried by), what it throws (where it is carried by, its turn, its size, 0:
     * none), and how far the train's doors are open.
     */
    setStrike = (lash: { clock: number; by: readonly number[] } | undefined, hurl: { by: readonly number[]; spin: number; size: number } | undefined, doors: number) => {
        setShaderUniform(this.material, 'strike', [lash?.clock ?? -1, doors, hurl?.size ?? 0, 0]);
        setShaderUniform(this.material, 'lashAt', [...(lash?.by ?? [0, 0, 0]), 0]);
        setShaderUniform(this.material, 'hurl', [...(hurl?.by ?? [0, 0, 0]), hurl?.spin ?? 0]);
    };

    /** The green portal: seconds since it began to open (none: not), its middle, and how strongly it lights what is round it. */
    setRift = (clock: number | undefined, at: readonly number[], light: number) => {
        setShaderUniform(this.material, 'rift', [clock ?? -1, ...at]);
        setShaderUniform(this.material, 'glow', [...at, light]);
    };

    /**
     * The chase's wreck: seconds since the arches gave way, the train's front car coming down,
     * how far it is carried off the end it hung from (`u`, up) as it slides back, and seconds
     * since its roof broke (none: not yet).
     */
    setWreck = (span: number, tilt: number, pivot: readonly [number, number], slid: readonly [number, number] = [0, 0], broke?: number) => {
        setShaderUniform(this.material, 'wreck', [span, tilt, ...pivot]);
        setShaderUniform(this.material, 'slid', [...slid, broke ?? -1, 0]);
    };

    /** The quarter's pit (seconds since its ground began to go, -1: not yet), and the ledge left along the arches. */
    setPit = (pit: number | undefined, ledge: number | undefined) => setShaderUniform(this.material, 'pit', [pit ?? -1, ledge ?? -1, 0, 0]);

    /** Lay what is along the line only up to ahead of a train at `u` (none: all of it is there). */
    setFront = (u: number | undefined) => setShaderFloat(this.material, 'front', u ?? NO_FRONT);

    /** Riding through a tunnel: how lit by its lamps (0 to 1), or not in one (none). */
    setTunnel = (light: number | undefined) => setShaderFloat(this.material, 'tunnel', light ?? -1);

    /** Whether its picture tears in bursts as the city breaks (never when less motion is asked for). */
    /** How hard the picture of it tears (0: not; 1 and over: as the city breaks, more the higher). */
    setTear = (strength: number) => setShaderFloat(this.material, 'tear', strength);

    /** Which of its mouths burst out last, and how long ago: those before it are out, none after. */
    setBurst = (mouth: number, seconds: number) => {
        this.burst = [mouth, seconds];
        this.sendBurst();
    };

    /** The burst's two numbers as last told, and the pursuing mouth's: how far along the street it is moved, and whether it is hidden. */
    private burst: [number, number] = [0, 0];
    private pursuit: [number, number] = [0, 0];
    private sendBurst = () => setShaderUniform(this.material, 'burst', [...this.burst, ...this.pursuit]);

    /** The mouth that pursues you is moved `shift` along the street from over the arcade's doors (0: where it stands), or hidden. */
    setPursuit = (shift: number, hidden: boolean) => {
        if (this.pursuit[0] === shift && this.pursuit[1] === +hidden) return;
        this.pursuit = [shift, +hidden];
        this.sendBurst();
    };

    /** Holds its mouths still, for when less motion is asked for. */
    holdStill = () => setShaderFloat(this.material, 'gnash', 0);

    /** How hard the hunt closes, 0 (patrol) to 1: the skin's tendrils turn toward you in light. */
    setMenace = (menace: number) => setShaderFloat(this.material, 'menace', menace);

    setPower = (power: number) => setShaderFloat(this.material, 'power', power);

    setAccent = (accent: Rgb) => setShaderUniform(this.material, 'accent', [...accent, 1]);

    /** How far the world has turned (`engine/effects/turn.ts`). */
    setTurn = (turn: Turn) => applyTurn(this.material, turn);

    setActive = (active: boolean) => {
        this.visible = active;
        setThinInstanceCount(this.mesh, active ? this.shown : 0);
    };

    update = (dt: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
    };
}
