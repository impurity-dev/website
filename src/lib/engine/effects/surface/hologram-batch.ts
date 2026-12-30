/**
 * The holograms of one place, drawn in a single call: each a `Hologram`, added over whatever is
 * behind. Not blocks (they are light); the `holo` shader draws what is on them.
 */
import { createBox, createShaderMaterial, setShaderFloat, type SceneContext, type ShaderMaterial } from '@babylonjs/lite';
import { Batch } from '#lib/engine/instancing/batch';
import type { Hologram } from '#lib/engine/effects/surface/hologram';
import type { ShaderLibrary } from '#lib/engine/shaders/library';

export type HologramBatchProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    name: string;
    holograms: readonly Hologram[];
};

export class HologramBatch extends Batch<Hologram> {
    private readonly material: ShaderMaterial;
    private time = 0;

    constructor(props: HologramBatchProps) {
        const { scene, shaders, name, holograms } = props;
        const mesh = createBox(scene.surface.engine, { size: 1 });
        mesh.name = name;
        mesh.renderOrder = 180;
        const material = createShaderMaterial({
            name,
            ...shaders.get('holo'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }],
            needAlphaBlending: true,
            blendMode: 'additive',
            depthWrite: false,
            backFaceCulling: true
        });
        mesh.material = material;
        super({ scene, mesh, items: holograms });
        this.material = material;
    }

    /**
     * Bring each on in its own time: `since` says how long ago its moment was (negative: not
     * yet). `still`: no ignition, for less motion.
     */
    power = (since: (index: number) => number, still = false) => {
        this.items.forEach((hologram, i) => hologram.ignite(since(i), still));
        this.sync();
    };

    update = (dt: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
    };
}
