import { FINE, STOREY_ROWS, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';
import type { WallLine } from './wall-line';

export type DrainpipeProps = {
    wall: WallLine;
    storeys: number;
    /** The fine column it runs down. */
    col: number;
};

/** A drainpipe down a wall, out from it, following the wall where it steps back. The floor is at the position's second axis, the wall's first column at its third. */
export class Drainpipe implements Placeable {
    private at: Transform = at([0, 0, 0]);

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    constructor(private readonly props: DrainpipeProps) {}

    emit = (put: Put) => {
        const { wall, storeys, col } = this.props;
        const [, floor, s0] = this.at.position;
        for (let r = 0; r < storeys * STOREY_ROWS; r++) put(wall.u(Math.floor(r / STOREY_ROWS), 1), floor + (r + 0.5) * FINE, s0 + (col + 0.5) * FINE, Material.Metal);
    };
}
