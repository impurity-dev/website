import { box, type Put } from '#lib/engine/voxels/facade';
import type { MaterialId } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type WallProps = {
    /** The extent of it across, up and along, each as from and to, from the position. */
    across: readonly [number, number];
    up: readonly [number, number];
    along: readonly [number, number];
    material: MaterialId;
    /** The size of one cube of it. */
    size: number;
};

/** A solid wall of cubes of one material. Its extents are measured from the position. */
export class Wall implements Placeable {
    private at: Transform = at([0, 0, 0]);

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    constructor(private readonly props: WallProps) {}

    emit = (put: Put) => {
        const { across, up, along, material, size } = this.props;
        const [u, y, s] = this.at.position;
        const shift = (range: readonly [number, number], by: number): [number, number] => [range[0] + by, range[1] + by];
        box(put, shift(across, u), shift(up, y), shift(along, s), material, size);
    };
}
