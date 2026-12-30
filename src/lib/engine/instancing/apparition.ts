/**
 * One thing that is there only while it burns (a doorway, a throat, a rift): a batch of one, shown
 * while its owner says it has power, and put out when the place it is in leaves the scene. It is never
 * brought back by `setActive(true)`: only its own power does that.
 */
import type { Instanced } from './batch';
import { Batch } from './batch';
import type { Mesh, SceneContext } from '@babylonjs/lite';

export type ApparitionProps<T extends Instanced> = { scene: SceneContext; mesh: Mesh; item: T };

export abstract class Apparition<T extends Instanced> extends Batch<T> {
    protected constructor(props: ApparitionProps<T>) {
        super({ scene: props.scene, mesh: props.mesh, items: [props.item] });
        this.switchTo(false);
    }

    /** Show it while `power` is more than nothing. */
    protected burns(power: boolean) {
        if (power !== this.shown) this.switchTo(power);
    }

    /** Told to leave the scene it goes dark; told to come back, it waits for its power. */
    override setActive = (active: boolean) => {
        if (!active) this.switchTo(false);
    };
}
