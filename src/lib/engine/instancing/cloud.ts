/**
 * A field of cubes packed once and moved by its shader: a cube is not a thing, so there are no item
 * objects, only the matrices, how many, and the one material that animates them. A `Cloud` is the
 * base of every such field: it owns the material and its clock (`time`), and each one's `update` is
 * its frame step (the clock, and whatever else its shader is told). Fields moved by a pose and not a
 * clock (the arms, the target's shell) extend `InstancedMesh` directly.
 */
import { setShaderFloat, type Mesh, type SceneContext, type ShaderMaterial } from '@babylonjs/lite';
import { InstancedMesh } from './instanced-mesh';

export type CloudProps = {
    scene: SceneContext;
    mesh: Mesh;
    /** What animates it; it is put on the mesh before the mesh is in the scene. */
    material: ShaderMaterial;
    /** Packed 16 floats each. */
    matrices: Float32Array;
    count: number;
    /** Each one's own colour stream (four floats each), for a material that reads it. */
    colours?: Float32Array;
};

export abstract class Cloud extends InstancedMesh {
    protected readonly material: ShaderMaterial;
    private seconds = 0;

    protected constructor(props: CloudProps) {
        props.mesh.material = props.material;
        super({ scene: props.scene, mesh: props.mesh });
        this.material = props.material;
        this.pack(props.matrices, props.count, props.colours);
    }

    /** Seconds its shader's clock has run. */
    get time() {
        return this.seconds;
    }

    /** One frame: the clock moves on, and what else its shader is told (its own arguments after `dt`). */
    abstract update(dt: number, ...rest: never[]): unknown;

    /** Move the clock on by `dt` and give it to the shader (an `update` begins here). */
    protected tick(dt: number) {
        this.seconds += dt;
        setShaderFloat(this.material, 'time', this.seconds);
    }

    /** Pack the cloud again (a cloud that is thrown anew, such as a splash). */
    protected pack(matrices: Float32Array, count: number, colours?: Float32Array) {
        this.lay(matrices, count);
        if (colours) this.layColours(colours);
    }
}
