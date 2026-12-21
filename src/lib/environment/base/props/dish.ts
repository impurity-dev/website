import { FINE, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type DishProps = {
    /** Which way it looks along the first axis: +1 or -1. */
    side: 1 | -1;
};

/** A satellite dish on a post. Its foot is at the position. */

export class Dish implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: DishProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    emit = (put: Put) => {
        const { side } = this.props;
        const [u, top, s] = this.at.position;
        for (let a = 0; a < Math.PI * 2; a += 0.35)
            for (let r = 0; r <= 1.6; r += FINE / 2) put(u + Math.cos(a) * r * 0.5 - side * r * 0.4, top + 2.5 + Math.sin(a) * r, s + Math.cos(a) * r, Material.Stone, FINE / 2);
        for (let y = top; y < top + 2.5; y += FINE / 2) put(u, y, s, Material.Metal, FINE / 2);
    };
}
