import { FINE, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type BracketProps = {
    /** Which way it reaches out from its wall along the first axis: +1 or -1. */
    side: 1 | -1;
    /** How far above and below its middle the two arms are. */
    reach: number;
};

/** Two metal arms holding something out from a wall. The position is on the wall, at the middle of the two. */
export class Bracket implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: BracketProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    emit = (put: Put) => {
        const { side, reach } = this.props;
        const [wall, y, s] = this.at.position;
        for (const dy of [reach, -reach]) for (let d = 0; d <= 2; d += FINE / 2) put(wall - side * d, y + dy, s, Material.Metal, FINE / 2);
    };
}
