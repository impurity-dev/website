import type { Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type WireProps = {
    /** How far it runs along the first axis, from its position. */
    span: number;
    /** How far it hangs at the middle. */
    sag: number;
    /** How far its far end is along the third axis from its near one. */
    skew: number;
    /** The size of one cube of it. */
    thin: number;
};

/** A wire slung across a gap, hanging in a curve. Its near end is at the position. */
export class Wire implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: WireProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    emit = (put: Put) => {
        const { span, sag, skew, thin } = this.props;
        const [x, y, z] = this.at.position;
        for (let u = x; u <= x + span; u += thin * 0.8) {
            const t = (u - x) / span;
            put(u, y - sag * Math.sin(t * Math.PI), z + skew * t, Material.Trim, thin);
        }
    };
}
