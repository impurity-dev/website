/**
 * The panes of window glass of one place, drawn in a single call (the train's windows, the arcade's
 * doors and cases): see-through, laid over everything solid. Each is a `Pane`; it starts hidden.
 */
import { createBox, createShaderMaterial, setShaderFloat, type SceneContext, type ShaderMaterial } from '@babylonjs/lite';
import { Batch } from '#lib/engine/instancing/batch';
import type { Pane } from '#lib/engine/effects/surface/pane';
import type { ShaderLibrary } from '#lib/engine/shaders/library';

export type PaneBatchProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    name: string;
    panes: readonly Pane[];
};

export class PaneBatch extends Batch<Pane> {
    private readonly material: ShaderMaterial;
    private time = 0;

    constructor(props: PaneBatchProps) {
        const { scene, shaders, name, panes } = props;
        const mesh = createBox(scene.surface.engine, { size: 1 });
        mesh.name = name;
        // after everything solid, so it can be laid over it
        mesh.renderOrder = 150;
        const material = createShaderMaterial({
            name,
            ...shaders.get('glass'),
            attributes: ['position', 'normal'],
            uniforms: [
                'view',
                'viewProjection',
                'cameraPosition',
                { name: 'time', type: 'f32' },
                { name: 'lit', type: 'f32', defaultValue: 1 },
                { name: 'calm', type: 'f32', defaultValue: 0 }
            ],
            needAlphaBlending: true,
            blendMode: 'alpha',
            depthWrite: false,
            backFaceCulling: true
        });
        mesh.material = material;
        super({ scene, mesh, items: panes });
        this.material = material;
        this.setActive(false);
    }

    /** The panes, to place. */
    get panes(): readonly Pane[] {
        return this.items;
    }

    /** Indoors there is no rain: a calm pane (1) is clear but for the lamps' reflection. */
    setCalm = (calm: boolean) => setShaderFloat(this.material, 'calm', calm ? 1 : 0);

    /** The panes have been set: lay them (while shown), `lit` as brightly as what is round them. */
    place = (lit = 1) => {
        if (!this.shown) return;
        this.sync();
        setShaderFloat(this.material, 'lit', lit);
    };

    update = (dt: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
    };
}
