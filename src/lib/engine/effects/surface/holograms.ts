/**
 * Holograms: sheets of moving light hung in the air, each in its colour, added over whatever is
 * behind. Not blocks (they are light); the `holo` shader draws what is on them.
 */
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import {
    addToScene,
    createBox,
    createShaderMaterial,
    removeFromScene,
    setShaderFloat,
    setThinInstanceCount,
    setThinInstances,
    type Mesh,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { ignite, type Lit } from '#lib/engine/effects/light/ignite';

export type Hologram = {
    /** Its middle. */
    at: Vec3Tuple;
    /** The way it looks (a step on the ground). */
    facing: readonly [number, number];
    wide: number;
    high: number;
    tint: Rgb;
};

/**
 * Each as a matrix: across it, up it and out of it, its colour in the spare row. `lit`: how far
 * each has come on (`ignite.ts`); none given, all are.
 */
const hologramMatrices = (holograms: readonly Hologram[], lit?: readonly Lit[]) => {
    const matrices = new Float32Array(holograms.length * 16);
    holograms.forEach(({ at, facing, wide, high, tint }, i) => {
        const n = Math.hypot(facing[0], facing[1]);
        const [fx, fz] = [facing[0] / n, facing[1] / n];
        const on = lit?.[i] ?? { wide: 1, high: 1, glow: 1 };
        const [w, h] = [wide * on.wide, high * on.high];
        matrices.set([fx * 0.05, 0, fz * 0.05, tint[0] * on.glow], i * 16);
        matrices.set([0, h, 0, tint[1] * on.glow], i * 16 + 4);
        matrices.set([-fz * w, 0, fx * w, tint[2] * on.glow], i * 16 + 8);
        matrices.set([at[0], at[1], at[2], 1], i * 16 + 12);
    });
    return matrices;
};

export type HologramsProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    name: string;
    holograms: readonly Hologram[];
};

export class Holograms extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private readonly count: number;
    private readonly holograms: readonly Hologram[];
    private shown = true;
    private lit = '';
    private time = 0;

    constructor(props: HologramsProps) {
        super();
        const { scene, shaders, name, holograms } = props;
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = name;
        this.mesh.pickable = false;
        this.mesh.renderOrder = 180;
        this.material = createShaderMaterial({
            name,
            ...shaders.get('holo'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }],
            needAlphaBlending: true,
            blendMode: 'additive',
            depthWrite: false,
            backFaceCulling: true
        });
        this.mesh.material = this.material;
        this.count = holograms.length;
        this.holograms = holograms;
        setThinInstances(this.mesh, hologramMatrices(holograms), this.count);
        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    /**
     * Bring each on in its own time: `since` says how long ago its moment was (negative: not
     * yet). `still`: no ignition, for less motion.
     */
    power = (since: (index: number) => number, still = false) => {
        const lit = this.holograms.map((_, i) => ignite(since(i), still));
        const key = lit.map((l) => `${l.wide.toFixed(2)} ${l.high.toFixed(2)} ${l.glow.toFixed(2)}`);
        if (key.join() === this.lit) return;
        this.lit = key.join();
        setThinInstances(this.mesh, hologramMatrices(this.holograms, lit), this.count);
        if (!this.shown) setThinInstanceCount(this.mesh, 0);
    };

    setActive = (active: boolean) => {
        this.shown = active;
        setThinInstanceCount(this.mesh, active ? this.count : 0);
    };

    update = (dt: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
    };
}
