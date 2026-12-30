/**
 * The screens of one place, drawn in a single call: each a `Screen`, flat sheets the `screen` shader
 * draws what is on, in coarse square pixels, as voxel as the wall behind.
 */
import { createBox, createShaderMaterial, setShaderFloat, type SceneContext, type ShaderMaterial } from '@babylonjs/lite';
import { Batch } from '#lib/engine/instancing/batch';
import type { Screen, ScreenState } from '#lib/engine/effects/surface/screen';
import type { ShaderLibrary } from '#lib/engine/shaders/library';

export type ScreenBatchProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    name: string;
    screens: readonly Screen[];
};

export class ScreenBatch extends Batch<Screen> {
    private readonly material: ShaderMaterial;
    private time = 0;

    constructor(props: ScreenBatchProps) {
        const { scene, shaders, name, screens } = props;
        const mesh = createBox(scene.surface.engine, { size: 1 });
        mesh.name = name;
        const material = createShaderMaterial({
            name,
            ...shaders.get('screen'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', 'cameraPosition', { name: 'time', type: 'f32' }],
            backFaceCulling: false
        });
        mesh.material = material;
        super({ scene, mesh, items: screens });
        this.material = material;
    }

    /** How each is now. */
    set = (state: (index: number) => ScreenState) => {
        this.items.forEach((screen, i) => screen.set(state(i)));
        this.sync();
    };

    update = (dt: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
    };
}
