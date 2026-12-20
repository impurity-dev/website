/**
 * Lit screens on walls with someone on them: a presenter talking, until every screen goes wrong
 * at once: one picture on all of them, flickering and jumping together. Flat sheets (the `screen` shader draws what is on them, in coarse square pixels, as
 * voxel as the wall behind). A screen of an `eye` shows nothing until it looks, and then one
 * great eye
 * (until they go wrong).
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
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/math/math';

export type Screen = {
    /** Its middle. */
    at: Vec3Tuple;
    /** The way it looks (a step on the ground). */
    facing: readonly [number, number];
    wide: number;
    high: number;
    shows: 'talker' | 'eye';
    /** Its own: who is on it, and when they speak. 0 to 1. */
    seed: number;
};

export type ScreenState = {
    /** How far it has come on: 0 dark to 1 whole. */
    on: number;
    /** How far it has gone wrong, all together: 0 to 1. */
    look: number;
    /** How far it has gone red: 0 to 1. */
    anger: number;
};

const CALM_SCREEN: ScreenState = { on: 1, look: 0, anger: 0 };

/**
 * Each as a matrix: out of it, up it and across it; in the spare row who it is (an eye's screen
 * past 1), how far it looks and how red. One that is off, or an eye's not yet looking, is
 * nothing.
 */
export const screenMatrices = (screens: readonly Screen[], states?: readonly ScreenState[]) => {
    const matrices = new Float32Array(screens.length * 16);
    screens.forEach(({ at, facing, wide, high, shows, seed }, i) => {
        const { on, look, anger } = states?.[i] ?? CALM_SCREEN;
        const open = shows === 'eye' ? on * Math.min(1, look * 2) : on;
        if (open <= 0) return;
        const n = Math.hypot(facing[0], facing[1]);
        const [fx, fz] = [facing[0] / n, facing[1] / n];
        matrices.set([fx * 0.05, 0, fz * 0.05, seed + (shows === 'eye' ? 1 : 0)], i * 16);
        matrices.set([0, high * open, 0, look], i * 16 + 4);
        matrices.set([-fz * wide, 0, fx * wide, anger], i * 16 + 8);
        matrices.set([at[0], at[1], at[2], 1], i * 16 + 12);
    });
    return matrices;
};

export type ScreensProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    name: string;
    screens: readonly Screen[];
};

export class Screens extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private readonly screens: readonly Screen[];
    private shown = true;
    private drawn = '';
    private time = 0;

    constructor(props: ScreensProps) {
        super();
        const { scene, shaders, name, screens } = props;
        this.screens = screens;
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = name;
        this.mesh.pickable = false;
        this.material = createShaderMaterial({
            name,
            ...shaders.get('screen'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', 'cameraPosition', { name: 'time', type: 'f32' }],
            backFaceCulling: false
        });
        this.mesh.material = this.material;
        setThinInstances(this.mesh, screenMatrices(screens), screens.length);
        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    /** How each is now. */
    set = (state: (index: number) => ScreenState) => {
        const states = this.screens.map((_, i) => state(i));
        const key = states.map((s) => `${s.on.toFixed(2)} ${s.look.toFixed(2)} ${s.anger.toFixed(2)}`).join();
        if (key === this.drawn) return;
        this.drawn = key;
        setThinInstances(this.mesh, screenMatrices(this.screens, states), this.screens.length);
        if (!this.shown) setThinInstanceCount(this.mesh, 0);
    };

    setActive = (active: boolean) => {
        this.shown = active;
        setThinInstanceCount(this.mesh, active ? this.screens.length : 0);
    };

    update = (dt: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
    };
}
