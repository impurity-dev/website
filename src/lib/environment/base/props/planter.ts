import { box, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type PlanterProps = {
    /** Which way it runs out from its corner along the first axis: +1 or -1. */
    side: 1 | -1;
};

/** A box of plant on a roof. Its corner is at the position. */

export class Planter implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: PlanterProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    emit = (put: Put) => {
        const { side } = this.props;
        const [u, top, s] = this.at.position;
        box(put, [u, u + side * 2.25], [top, top + 1.5], [s, s + 3], Material.Metal);
    };
}
