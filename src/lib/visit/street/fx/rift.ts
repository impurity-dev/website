/**
 * The inside of the green portal under you in the fall: not voxels but light, a disc drawn by
 * the `rift` shader, lying in the ring of voxels the street's own cubes make round it. It opens
 * out from its middle as the ring locks together.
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
import { RIFT } from './fall';

/** How wide the light inside is, to the ring's inner edge. */
const INSIDE = RIFT.radius - 1;

/** The disc's matrix (Babylon layout): flat, `INSIDE` either way, at `at`. */
const riftMatrix = ([x, y, z]: Vec3Tuple) => new Float32Array([INSIDE * 2, 0, 0, 0, 0, 0.1, 0, 0, 0, 0, INSIDE * 2, 0, x, y, z, 1]);

/**
 * Seconds since the portal began to open, while it is there to see (none: not opened yet, or
 * closed again once you are through).
 */
export const riftOpen = (t: number | undefined) => (t === undefined || t > RIFT.reached + 3 ? undefined : t);

/** How far open the light inside is, `t` seconds after the portal began to open (0 to 1). */
export const riftForm = (t: number | undefined) => (t === undefined || t < 0 ? 0 : Math.min(1, Math.max(0, (t - RIFT.forms * 0.3) / (RIFT.forms * 0.7))));

export type RiftDiscProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    at: Vec3Tuple;
};

export class RiftDisc extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private time = 0;
    private shown = false;

    constructor(props: RiftDiscProps) {
        super();
        const { scene, shaders, at } = props;
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = 'rift';
        this.mesh.pickable = false;
        this.material = createShaderMaterial({
            name: 'rift',
            ...shaders.get('rift'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }, { name: 'riftForm', type: 'f32', defaultValue: 0 }]
        });
        this.mesh.material = this.material;
        setThinInstances(this.mesh, riftMatrix(at), 1);
        setThinInstanceCount(this.mesh, 0);
        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    /** Seconds since the portal began to open (none: it has not), and time passing. */
    update = (dt: number, opened: number | undefined) => {
        this.time += dt;
        const form = riftForm(opened);
        setShaderFloat(this.material, 'time', this.time);
        setShaderFloat(this.material, 'riftForm', form);
        const show = form > 0;
        if (show !== this.shown) setThinInstanceCount(this.mesh, show ? 1 : 0);
        this.shown = show;
    };

    setActive = (active: boolean) => {
        if (!active) {
            setThinInstanceCount(this.mesh, 0);
            this.shown = false;
        }
    };
}
