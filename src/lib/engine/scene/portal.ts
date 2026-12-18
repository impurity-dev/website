/**
 * The light in a doorway you can go through: a sheet drawn by the `doorway` shader, a passage
 * with depth to it. Only ways in have one; a door that cannot be gone through is voxels.
 */
import { Lifecycle } from '#lib/core/lifecycle';
import {
    addToScene,
    createBox,
    createShaderMaterial,
    removeFromScene,
    setShaderFloat,
    setShaderUniform,
    setThinInstanceCount,
    setThinInstances,
    type Mesh,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/shared/math';

export type PortalSpec = {
    /** Its middle. */
    at: Vec3Tuple;
    /** The way it faces: level, of length one. */
    facing: Vec3Tuple;
    /** Half its width and half its height. */
    half: readonly [number, number];
    round?: boolean;
    tint: Vec3Tuple;
};

/** The sheet's matrix (Babylon layout): across, up and out of the way it faces. */
export const doorwayMatrix = ({ at: [x, y, z], facing: [fx, , fz], half: [w, h] }: PortalSpec) =>
    new Float32Array([fz * w * 2, 0, -fx * w * 2, 0, 0, h * 2, 0, 0, fx, 0, fz, 0, x, y, z, 1]);

export type PortalProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    spec: PortalSpec;
};

export class Portal extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private time = 0;
    private shown = false;

    constructor(props: PortalProps) {
        super();
        const { scene, shaders, spec } = props;
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = 'doorway';
        this.mesh.pickable = false;
        this.material = createShaderMaterial({
            name: 'doorway',
            ...shaders.get('doorway'),
            attributes: ['position', 'normal'],
            uniforms: [
                'view',
                'viewProjection',
                { name: 'time', type: 'f32' },
                { name: 'power', type: 'f32', defaultValue: 0 },
                { name: 'round', type: 'f32', defaultValue: spec.round ? 1 : 0 },
                { name: 'tint', type: 'vec3<f32>', defaultValue: spec.tint }
            ]
        });
        this.mesh.material = this.material;
        setShaderUniform(this.material, 'tint', spec.tint);
        setShaderFloat(this.material, 'round', spec.round ? 1 : 0);
        setThinInstances(this.mesh, doorwayMatrix(spec), 1);
        setThinInstanceCount(this.mesh, 0);
        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    /** Time passing, and how brightly it burns (0: not there). */
    update = (dt: number, power: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
        setShaderFloat(this.material, 'power', power);
        const show = power > 0;
        if (show !== this.shown) setThinInstanceCount(this.mesh, show ? 1 : 0);
        this.shown = show;
    };

    setActive = (active: boolean) => {
        if (active) return;
        setThinInstanceCount(this.mesh, 0);
        this.shown = false;
    };
}
