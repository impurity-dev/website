/**
 * A fixed number of things that come and go every frame (chunks, pieces of confetti, marks, drops).
 * Each pool keeps `capacity` reusable item objects and one buffer, made once; a frame rewrites the
 * first few items and lays them, and allocates nothing.
 */
import type { Mesh, SceneContext } from '@babylonjs/lite';
import type { Instanced } from './batch';
import { InstancedMesh } from './instanced-mesh';

export type PoolProps<T extends Instanced> = {
    scene: SceneContext;
    mesh: Mesh;
    /** The reusable objects, one per place in the pool. */
    items: readonly T[];
    /** The items write their colours too (three floats each), and the mesh's material reads them. */
    coloured?: boolean;
};

export abstract class Pool<T extends Instanced> extends InstancedMesh {
    protected readonly items: readonly T[];
    private readonly matrices: Float32Array;
    private readonly colours: Float32Array | undefined;

    protected constructor(props: PoolProps<T>) {
        super({ scene: props.scene, mesh: props.mesh });
        this.items = props.items;
        this.matrices = new Float32Array(this.items.length * 16);
        this.colours = props.coloured ? new Float32Array(this.items.length * 3) : undefined;
        this.lay(this.matrices, this.items.length);
        this.showFirst(0);
    }

    get capacity() {
        return this.items.length;
    }

    /** Lay the first `n` items (all there are, if fewer) and draw only those; none: nothing is drawn. */
    protected fill(n: number) {
        const used = Math.min(n, this.items.length);
        for (let i = 0; i < used; i++) {
            const item = this.items[i];
            item.writeMatrix(this.matrices, i * 16);
            if (this.colours) item.writeColour?.(this.colours, i * 3);
            item.settle();
        }
        if (used) {
            this.lay(this.matrices, used);
            if (this.colours) this.layColours(this.colours);
        }
        this.showFirst(used);
    }
}
