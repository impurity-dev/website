/** The inside of the great mouth (`mouth.ts`): a disc behind its teeth, drawn by the `throat` shader. */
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
import { FLOOR, streetPoint } from '#lib/visit/street/layout';
import { GREAT, mouthOpen, THROAT } from './mouth';

/** The disc's matrix (Babylon layout): flat, behind the teeth, past the gums either way. */
export const throatMatrix = () => {
    const [u, y, s] = GREAT.at;
    const [x, high, z] = streetPoint(s, u, FLOOR + y - THROAT.deep * GREAT.radius);
    const side = GREAT.radius * THROAT.radius * 2;
    return new Float32Array([side, 0, 0, 0, 0, 0.1, 0, 0, 0, 0, side, 0, x, high, z, 1]);
};

export type ThroatProps = { scene: SceneContext; shaders: ShaderLibrary };

export class Throat extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private time = 0;
    private shown = false;

    constructor(props: ThroatProps) {
        super();
        const { scene, shaders } = props;
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = 'throat';
        this.mesh.pickable = false;
        this.material = createShaderMaterial({
            name: 'throat',
            ...shaders.get('throat'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }, { name: 'open', type: 'f32', defaultValue: 0 }]
        });
        this.mesh.material = this.material;
        setThinInstances(this.mesh, throatMatrix(), 1);
        setThinInstanceCount(this.mesh, 0);
        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    /** Time passing, and seconds since the shutter gave way (none: it has not). */
    update = (dt: number, since: number | undefined) => {
        this.time += dt;
        const open = mouthOpen(since);
        setShaderFloat(this.material, 'time', this.time);
        setShaderFloat(this.material, 'open', open);
        const show = open > 0;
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
