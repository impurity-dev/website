/**
 * The inside of the green portal under you in the fall: not voxels but light, a disc drawn by
 * the `rift` shader, lying in the ring of voxels the street's own cubes make round it. It opens
 * out from its middle as the ring locks together.
 */
import { Apparition } from '#lib/engine/instancing/apparition';
import { Disc } from '#lib/engine/effects/surface/disc';
import { createBox, createShaderMaterial, setShaderFloat, type SceneContext, type ShaderMaterial } from '@babylonjs/lite';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { RIFT } from './fall';

/** How wide the light inside is, to the ring's inner edge. */
const INSIDE = RIFT.radius - 1;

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

export class RiftDisc extends Apparition<Disc> {
    private readonly material: ShaderMaterial;
    private time = 0;

    constructor(props: RiftDiscProps) {
        const { scene, shaders, at } = props;
        const mesh = createBox(scene.surface.engine, { size: 1 });
        mesh.name = 'rift';
        const material = createShaderMaterial({
            name: 'rift',
            ...shaders.get('rift'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }, { name: 'riftForm', type: 'f32', defaultValue: 0 }]
        });
        mesh.material = material;
        // flat, `INSIDE` either way, at `at`
        super({ scene, mesh, item: new Disc({ at, width: INSIDE * 2 }) });
        this.material = material;
    }

    /** Seconds since the portal began to open (none: it has not), and time passing. */
    update = (dt: number, opened: number | undefined) => {
        this.time += dt;
        const form = riftForm(opened);
        setShaderFloat(this.material, 'time', this.time);
        setShaderFloat(this.material, 'riftForm', form);
        this.burns(form > 0);
    };
}
