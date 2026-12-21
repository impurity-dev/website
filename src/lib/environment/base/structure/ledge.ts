import { FINE, STOREY_ROWS, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type LedgeProps = {
    side: 1 | -1;
    /** The wall's line, from the middle of the street. */
    face: number;
    /** The storey the front steps back at. */
    storey: number;
    /** How many fine columns wide it is. */
    cols: number;
};

/** The ledge where a front steps back: three cubes of stone and a rail. The floor is at the position's second axis, the wall's first column at its third. */
export class Ledge implements Placeable {
    private at: Transform = at([0, 0, 0]);

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    constructor(private readonly props: LedgeProps) {}

    emit = (put: Put) => {
        const { side, face, storey, cols } = this.props;
        const [, floor, s0] = this.at.position;
        const y = floor + (storey * STOREY_ROWS + 0.5) * FINE - FINE;
        for (let c = 0; c < cols; c++) {
            const s = s0 + (c + 0.5) * FINE;
            for (let d = 0; d < 3; d++) put(side * (face + FINE / 2 + d * FINE), y, s, Material.Stone);
            if (c % 2 === 0) put(side * (face + FINE / 2), y + FINE, s, Material.Metal);
            put(side * (face + FINE / 2), y + 2 * FINE, s, Material.Metal);
        }
    };
}
