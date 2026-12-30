/**
 * Many of one thing drawn in a single call. Each is a real object that knows only itself (where it
 * is, its colour, how far it has come on); a `Batch` is the series of them: one mesh, one
 * material, one thin-instance buffer it lays from their matrices when any has changed.
 */
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { addToScene, removeFromScene, setThinInstanceCount, setThinInstances, type Mesh, type SceneContext } from '@babylonjs/lite';

/** What a batch reads of each one it draws: 16 floats, and whether they are no longer the last laid. */
export interface Instanced {
    readonly changed: boolean;
    /** Write its 4x4 matrix (column by column; the spare row of each column is the shader's) at `offset`. */
    writeMatrix(out: Float32Array, offset: number): void;
    /** Called once its matrix has been laid. */
    settle(): void;
}

const MATRIX = 16;

export type BatchProps<T extends Instanced> = {
    scene: SceneContext;
    /** The one mesh every instance is a copy of, its material already on it. */
    mesh: Mesh;
    items: readonly T[];
};

export abstract class Batch<T extends Instanced> extends Lifecycle {
    protected readonly mesh: Mesh;
    protected readonly items: T[];
    private shown = true;
    private stale = true;

    protected constructor(props: BatchProps<T>) {
        super();
        const { scene, mesh, items } = props;
        this.mesh = mesh;
        this.items = [...items];
        mesh.pickable = false;
        this.sync();
        addToScene(scene, mesh);
        this.ownSubscriber(() => removeFromScene(scene, mesh));
    }

    get size() {
        return this.items.length;
    }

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

    setActive = (active: boolean) => {
        this.shown = active;
        setThinInstanceCount(this.mesh, active ? this.items.length : 0);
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
        setThinInstances(this.mesh, matrices, this.items.length);
        if (!this.shown) setThinInstanceCount(this.mesh, 0);
    };

    abstract update(dt: number): void;
}
