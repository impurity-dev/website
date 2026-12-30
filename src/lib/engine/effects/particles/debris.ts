/**
 * Pieces of what falls with you (the fall's swirl of voxels and the city's cars, people and
 * blocks): plain cubes, each placed, turned and sized by the page every frame. A `ChunkPool` keeps a
 * fixed number of reusable `Chunk`s and draws the first few; a frame allocates nothing.
 */
import { createBox, createShaderMaterial, type Mesh, type SceneContext } from '@babylonjs/lite';
import type { Instanced } from '#lib/engine/instancing/batch';
import { Pool } from '#lib/engine/instancing/pool';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/math/math';

/** What to draw of a cube: its middle, how far it has turned, and its edge. */
export type ChunkSpec = { at: Vec3Tuple; spin: number; size: number };

/** One cube, tumbling about a slanted axis so no two faces stay square to you. */
export class Chunk implements Instanced {
    private spec: ChunkSpec = { at: [0, 0, 0], spin: 0, size: 0 };
    private dirty = true;

    get changed() {
        return this.dirty;
    }

    set = (spec: ChunkSpec) => {
        this.spec = spec;
        this.dirty = true;
    };

    writeMatrix = (out: Float32Array, offset: number) => {
        const { at, spin, size } = this.spec;
        const c = Math.cos(spin);
        const s = Math.sin(spin);
        // a turn about (1, 1, 0) / sqrt 2, then scaled
        const k = 0.5;
        const r = [c + k * (1 - c), k * (1 - c), s * Math.SQRT1_2, k * (1 - c), c + k * (1 - c), -s * Math.SQRT1_2, -s * Math.SQRT1_2, s * Math.SQRT1_2, c];
        out.set([r[0] * size, r[3] * size, r[6] * size, 0, r[1] * size, r[4] * size, r[7] * size, 0, r[2] * size, r[5] * size, r[8] * size, 0, at[0], at[1], at[2], 1], offset);
    };

    settle = () => {
        this.dirty = false;
    };
}

export type ChunkPoolProps = {
    scene: SceneContext;
    /** The one cube mesh, its material on it. */
    mesh: Mesh;
    /** How many chunks it can draw at once. */
    capacity: number;
};

/** A fixed number of chunks, made once; `place` sets the first few and draws them. */
export class ChunkPool extends Pool<Chunk> {
    constructor(props: ChunkPoolProps) {
        super({ scene: props.scene, mesh: props.mesh, items: Array.from({ length: props.capacity }, () => new Chunk()) });
    }

    /** Draw exactly `chunks` (none: nothing drawn). */
    place = (chunks: readonly ChunkSpec[]) => {
        const n = Math.min(chunks.length, this.capacity);
        for (let i = 0; i < n; i++) this.items[i].set(chunks[i]);
        this.fill(n);
    };
}

export type DebrisEmitterProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** How many chunks it can draw at once. */
    capacity: number;
};

/** The fall's debris, and the street's blasts: a `ChunkPool` with the `debris` shader. */
export class DebrisEmitter extends ChunkPool {
    constructor(props: DebrisEmitterProps) {
        const { scene, shaders, capacity } = props;
        const mesh = createBox(scene.surface.engine, { size: 1 });
        mesh.name = 'fall-debris';
        mesh.material = createShaderMaterial({
            name: 'fall-debris',
            ...shaders.get('debris'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', 'cameraPosition'],
            backFaceCulling: true
        });
        super({ scene, mesh, capacity });
    }
}
