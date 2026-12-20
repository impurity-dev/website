/**
 * Pieces of what falls with you (the fall's swirl of voxels and the city's cars, people and
 * blocks): plain cubes, each placed, turned and sized by the page every frame. A handful at most,
 * so the matrices are rebuilt on the CPU.
 */
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import {
    addToScene,
    createBox,
    createShaderMaterial,
    removeFromScene,
    setThinInstanceCount,
    setThinInstances,
    type Mesh,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/math/math';

/** A cube to draw: its middle, how far it has turned, and its edge. */
export type Chunk = { at: Vec3Tuple; spin: number; size: number };

/**
 * The matrices (column-major, 16 numbers each) of `chunks`, tumbling about a slanted axis so no
 * two faces stay square to you; the rest of the `capacity` are collapsed to nothing.
 */
export const chunkMatrices = (chunks: readonly Chunk[], capacity: number): Float32Array => {
    const out = new Float32Array(capacity * 16);
    chunks.slice(0, capacity).forEach(({ at, spin, size }, i) => {
        const c = Math.cos(spin);
        const s = Math.sin(spin);
        // a turn about (1, 1, 0) / sqrt 2, then scaled
        const k = 0.5;
        const r = [c + k * (1 - c), k * (1 - c), s * Math.SQRT1_2, k * (1 - c), c + k * (1 - c), -s * Math.SQRT1_2, -s * Math.SQRT1_2, s * Math.SQRT1_2, c];
        out.set([r[0] * size, r[3] * size, r[6] * size, 0, r[1] * size, r[4] * size, r[7] * size, 0, r[2] * size, r[5] * size, r[8] * size, 0, at[0], at[1], at[2], 1], i * 16);
    });
    return out;
};

export type DebrisEmitterProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** How many chunks it can draw at once. */
    capacity: number;
};

export class DebrisEmitter extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;

    private readonly scene: SceneContext;
    private readonly capacity: number;

    constructor(props: DebrisEmitterProps) {
        super();
        const { scene, shaders, capacity } = props;
        this.scene = scene;
        this.capacity = capacity;
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = 'fall-debris';
        this.mesh.pickable = false;
        this.material = createShaderMaterial({
            name: 'fall-debris',
            ...shaders.get('debris'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', 'cameraPosition'],
            backFaceCulling: true
        });
        this.mesh.material = this.material;
        setThinInstances(this.mesh, new Float32Array(capacity * 16), capacity);
        setThinInstanceCount(this.mesh, 0);
        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    /** Draw exactly `chunks` (none: nothing drawn). */
    place = (chunks: readonly Chunk[]) => {
        const n = Math.min(chunks.length, this.capacity);
        if (n) setThinInstances(this.mesh, chunkMatrices(chunks, this.capacity), n);
        setThinInstanceCount(this.mesh, n);
    };
}
