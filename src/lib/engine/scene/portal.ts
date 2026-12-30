/**
 * The light in a doorway you can go through: a sheet drawn by the `doorway` shader, a passage
 * with depth to it. Only ways in have one; a door that cannot be gone through is voxels.
 */
import { Apparition } from '#lib/engine/instancing/apparition';
import type { Instanced } from '#lib/engine/instancing/batch';
import { createBox, createShaderMaterial, setShaderFloat, setShaderUniform, type SceneContext, type ShaderMaterial } from '@babylonjs/lite';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/math/math';

type PortalSpec = {
    /** Its middle. */
    at: Vec3Tuple;
    /** The way it faces: level, of length one. */
    facing: Vec3Tuple;
    /** Half its width and half its height. */
    half: readonly [number, number];
    round?: boolean;
    tint: Vec3Tuple;
};

type DoorwayProps = PortalSpec;

/** The sheet of light in a doorway: across, up and out of the way it faces (Babylon layout). */
export class Doorway implements Instanced {
    private dirty = true;

    constructor(private readonly props: DoorwayProps) {}

    get changed() {
        return this.dirty;
    }

    writeMatrix = (out: Float32Array, offset: number) => {
        const {
            at: [x, y, z],
            facing: [fx, , fz],
            half: [w, h]
        } = this.props;
        out.set([fz * w * 2, 0, -fx * w * 2, 0, 0, h * 2, 0, 0, fx, 0, fz, 0, x, y, z, 1], offset);
    };

    settle = () => {
        this.dirty = false;
    };
}

export type PortalProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    spec: PortalSpec;
};

export class Portal extends Apparition<Doorway> {
    private readonly material: ShaderMaterial;
    private time = 0;

    constructor(props: PortalProps) {
        const { scene, shaders, spec } = props;
        const mesh = createBox(scene.surface.engine, { size: 1 });
        mesh.name = 'doorway';
        const material = createShaderMaterial({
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
        mesh.material = material;
        setShaderUniform(material, 'tint', spec.tint);
        setShaderFloat(material, 'round', spec.round ? 1 : 0);
        super({ scene, mesh, item: new Doorway(spec) });
        this.material = material;
    }

    /** Time passing, and how brightly it burns (0: not there). */
    update = (dt: number, power: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
        setShaderFloat(this.material, 'power', power);
        this.burns(power > 0);
    };
}
