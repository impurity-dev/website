import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import {
    addToScene,
    createCylinder,
    createShaderMaterial,
    removeFromScene,
    setShaderFloat,
    setShaderVector3,
    type Mesh,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { ShaderLibrary } from '#lib/engine/shaders/library';

export type BeamShape = {
    /** Where the light comes from. */
    apex: Vec3Tuple;
    /** The middle of where it lands. */
    tip: Vec3Tuple;
    /** Radius where it lands. */
    radius: number;
    /** Brightness, 0..1; nothing is drawn at 0. */
    power: number;
    /** Changes its colour from the one it was made with. */
    tint?: Rgb;
};

export type BeamProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    name: string;
    tint: Rgb;
};

/** A smooth, see-through cone of light that adds itself over whatever is behind it. */
export class Beam extends Lifecycle {
    private readonly material: ShaderMaterial;
    private time = 0;

    constructor(props: BeamProps) {
        super();
        const { scene, shaders, name, tint } = props;
        const mesh: Mesh = createCylinder(scene.surface.engine, {
            height: 1,
            diameterTop: 0,
            diameterBottom: 2,
            tessellation: 128
        });
        mesh.name = name;
        mesh.pickable = false;
        // after everything solid, so it can be laid over it
        mesh.renderOrder = 200;
        this.material = createShaderMaterial({
            name,
            ...shaders.get('beam'),
            attributes: ['position', 'normal'],
            uniforms: [
                'viewProjection',
                'view',
                'cameraPosition',
                { name: 'time', type: 'f32' },
                { name: 'apex', type: 'vec3<f32>' },
                { name: 'tip', type: 'vec3<f32>' },
                { name: 'radius', type: 'f32' },
                { name: 'power', type: 'f32' },
                { name: 'tint', type: 'vec3<f32>', defaultValue: tint }
            ],
            needAlphaBlending: true,
            blendMode: 'additive',
            depthWrite: false,
            backFaceCulling: true
        });
        mesh.material = this.material;
        addToScene(scene, mesh);
        this.ownSubscriber(() => removeFromScene(scene, mesh));
    }

    /** Aim it, or pass nothing to switch it off. */
    set = (shape: BeamShape | undefined, dt: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
        setShaderFloat(this.material, 'power', shape?.power ?? 0);
        setShaderFloat(this.material, 'radius', shape && shape.power > 0 ? shape.radius : 0);
        if (!shape) {
            // collapsed to a point, so it costs no pixels
            setShaderVector3(this.material, 'apex', [0, 0, 0]);
            setShaderVector3(this.material, 'tip', [0, 0, 0]);
            return;
        }
        if (shape.tint) setShaderVector3(this.material, 'tint', shape.tint);
        setShaderVector3(this.material, 'apex', shape.apex);
        setShaderVector3(this.material, 'tip', shape.tip);
    };
}
