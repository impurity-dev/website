/**
 * The plumbing every thin-instance drawer repeats: its one mesh is in the scene while it lives, hidden
 * from picking, and shown or hidden as a whole. `Batch`, `Pool` and `Cloud` extend it; nothing else
 * outside `engine/instancing/` calls `setThinInstances` or `setThinInstanceCount` (a guard test holds it).
 */
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { addToScene, removeFromScene, setThinInstanceColors, setThinInstanceCount, setThinInstances, type Mesh, type SceneContext } from '@babylonjs/lite';

export type InstancedMeshProps = {
    scene: SceneContext;
    /** The one mesh every instance is a copy of, its material already on it. */
    mesh: Mesh;
};

export abstract class InstancedMesh extends Lifecycle {
    protected readonly mesh: Mesh;
    protected shown = true;
    private laid = 0;
    /** How many the mesh is told to draw now. */
    private drawn = 0;

    protected constructor(props: InstancedMeshProps) {
        super();
        const { scene, mesh } = props;
        this.mesh = mesh;
        mesh.pickable = false;
        addToScene(scene, mesh);
        this.ownSubscriber(() => removeFromScene(scene, mesh));
    }

    /** How many are laid, and drawn while shown. */
    get count() {
        return this.laid;
    }

    setActive = (active: boolean) => this.switchTo(active);

    /** Show or hide it as a whole (a subclass that is told differently by its owner calls this itself). */
    protected switchTo(active: boolean) {
        this.shown = active;
        this.drawn = active ? this.laid : 0;
        setThinInstanceCount(this.mesh, this.drawn);
    }

    /** Lay `count` matrices (16 floats each) on the mesh. */
    protected lay(matrices: Float32Array, count: number) {
        this.laid = count;
        setThinInstances(this.mesh, matrices, count);
        this.drawn = count;
        if (!this.shown) this.showFirst(count);
    }

    /** Draw only the first `count` of what is laid (none: nothing). */
    protected showFirst(count: number) {
        this.laid = count;
        const draw = this.shown ? count : 0;
        if (draw === this.drawn) return;
        this.drawn = draw;
        setThinInstanceCount(this.mesh, draw);
    }

    /** Each instance's own colour, three floats each, for a mesh whose material reads them. */
    protected layColours(colours: Float32Array) {
        setThinInstanceColors(this.mesh, colours);
    }
}
