/** The inside of the great mouth (`mouth.ts`): a disc behind its teeth, drawn by the `throat` shader. */
import { Apparition } from '#lib/engine/instancing/apparition';
import { Disc } from '#lib/engine/effects/surface/disc';
import { createBox, createShaderMaterial, setShaderFloat, type SceneContext, type ShaderMaterial } from '@babylonjs/lite';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { FLOOR, streetPoint } from '#lib/visit/street/layout';
import { GREAT, mouthOpen, THROAT } from './mouth';

/** The disc: flat, behind the teeth, past the gums either way. */
export const throatDisc = () => {
    const [u, y, s] = GREAT.at;
    return new Disc({ at: streetPoint(s, u, FLOOR + y - THROAT.deep * GREAT.radius), width: GREAT.radius * THROAT.radius * 2 });
};

export type ThroatProps = { scene: SceneContext; shaders: ShaderLibrary };

export class Throat extends Apparition<Disc> {
    private readonly material: ShaderMaterial;
    private time = 0;

    constructor(props: ThroatProps) {
        const { scene, shaders } = props;
        const mesh = createBox(scene.surface.engine, { size: 1 });
        mesh.name = 'throat';
        const material = createShaderMaterial({
            name: 'throat',
            ...shaders.get('throat'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }, { name: 'open', type: 'f32', defaultValue: 0 }]
        });
        mesh.material = material;
        super({ scene, mesh, item: throatDisc() });
        this.material = material;
    }

    /** Time passing, and seconds since the shutter gave way (none: it has not). */
    update = (dt: number, since: number | undefined) => {
        this.time += dt;
        const open = mouthOpen(since);
        setShaderFloat(this.material, 'time', this.time);
        setShaderFloat(this.material, 'open', open);
        this.burns(open > 0);
    };
}
