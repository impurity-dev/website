/**
 * Many of one thing drawn in a single call. Each is a real object that knows only itself (where it
 * is, its colour, how far it has come on); a `Batch` is the series of them: one mesh, one
 * material, one thin-instance buffer it lays from their matrices when any has changed.
 */
import { type Mesh, type SceneContext } from '@babylonjs/lite';
import { InstancedMesh } from './instanced-mesh';

/** What a batch reads of each one it draws: 16 floats, and whether they are no longer the last laid. */
export interface Instanced {
    readonly changed: boolean;
    /** Write its 4x4 matrix (column by column; the spare row of each column is the shader's) at `offset`. */
    writeMatrix(out: Float32Array, offset: number): void;
    /** Called once its matrix has been laid. */
    settle(): void;
    /** Its own colour, three floats at `offset`, for a batch whose mesh takes per-instance colours. */
    writeColour?(out: Float32Array, offset: number): void;
}

const MATRIX = 16;

export type BatchProps<T extends Instanced> = {
    scene: SceneContext;
    /** The one mesh every instance is a copy of, its material already on it. */
    mesh: Mesh;
    items: readonly T[];
};

export abstract class Batch<T extends Instanced> extends InstancedMesh {
    protected readonly items: T[];
    private stale = true;

    protected constructor(props: BatchProps<T>) {
        super({ scene: props.scene, mesh: props.mesh });
        this.items = [...props.items];
        this.sync();
    }

    get size() {
        return this.items.length;
    }

    /** One frame: whatever the batch keeps time or state by (its own arguments after `dt`), then it lays what changed. */
    abstract update(dt: number, ...rest: never[]): void;

    /** Called after every lay, for a batch with more to send than the matrices (a buffer of its own). */
    protected onLaid(): void {}

    add = (item: T) => {
        this.items.push(item);
        this.stale = true;
        this.sync();
    };

    remove = (item: T) => {
        const at = this.items.indexOf(item);
        if (at < 0) return;
        this.items.splice(at, 1);
        this.stale = true;
        this.sync();
    };

    /** Lay every matrix again, but only when the series or one of them has changed. */
    protected sync = () => {
        if (!this.stale && !this.items.some((item) => item.changed)) return;
        const matrices = new Float32Array(this.items.length * MATRIX);
        this.items.forEach((item, i) => {
            item.writeMatrix(matrices, i * MATRIX);
            item.settle();
        });
        this.stale = false;
        this.lay(matrices, this.items.length);
        this.onLaid();
    };
}
