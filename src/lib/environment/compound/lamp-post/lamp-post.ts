import { FINE, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Anchored, Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type LampPostProps = {
    /** Which way its arm reaches out along the first axis: +1 or -1. */
    side: 1 | -1;
    /** How tall the pole is. */
    high: number;
};

/** How far the arm reaches out over the way. */
const ARM = 2.5;

/** A lamp on a post: a thin pole, an arm out over the way, a warm lantern hung from its end. Its foot is at the position. Named place: `lantern`. */
export class LampPost implements Placeable, Anchored {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: LampPostProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    anchor = (name: string): Transform => {
        const { side, high } = this.props;
        const [u, floor, s] = this.at.position;
        if (name === 'lantern') return at([u - side * ARM, floor + high - FINE, s]);
        throw new Error(`no anchor '${name}'`);
    };

    emit = (put: Put) => {
        const { side, high } = this.props;
        const [u, floor, s] = this.at.position;
        for (let y = floor; y < floor + high; y += FINE / 2) put(u, y, s, Material.Metal, FINE / 2);
        for (let d = 0; d < ARM; d += FINE / 2) put(u - side * d, floor + high, s, Material.Metal, FINE / 2);
        const [lu, ly] = this.anchor('lantern').position;
        put(lu, ly, s, Material.Lantern);
    };
}
