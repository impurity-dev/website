import type { Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type PaperLanternProps = {
    /** The size of one cube of it. */
    thin: number;
};

/** A paper lantern of small cubes, two by two and three tall, capped dark at each end. Its top is at the position. */
export class PaperLantern implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: PaperLanternProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    emit = (put: Put) => {
        const { thin } = this.props;
        const [u, y, s] = this.at.position;
        for (let dy = 0; dy < 3; dy++) for (const du of [0, thin]) for (const ds of [0, thin]) put(u + du, y - dy * thin, s + ds, Material.Lantern, thin);
        for (const du of [0, thin])
            for (const ds of [0, thin]) {
                put(u + du, y + thin, s + ds, Material.Trim, thin);
                put(u + du, y - 3 * thin, s + ds, Material.Trim, thin);
            }
    };
}
