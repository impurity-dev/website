import { FINE, STOREY_ROWS, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';
import type { WallLine } from './wall-line';

export type NeonTrimProps = {
    wall: WallLine;
    storeys: number;
    cols: number;
    /** The column its tube runs up. */
    col: number;
};

/** Neon tubes on a wall, standing off it: one up an edge, one along the first floor. (Lit words are a `NeonPanel`.) The floor is at the position's second axis, the wall's first column at its third. */
export class NeonTrim implements Placeable {
    private at: Transform = at([0, 0, 0]);

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    constructor(private readonly props: NeonTrimProps) {}

    emit = (put: Put) => {
        const { wall, storeys, cols, col } = this.props;
        const [, floor, s0] = this.at.position;
        const rowY = (r: number) => floor + (r + 0.5) * FINE;
        const colS = (c: number) => s0 + (c + 0.5) * FINE;
        for (let r = STOREY_ROWS; r < storeys * STOREY_ROWS; r++) put(wall.u(Math.floor(r / STOREY_ROWS), 1), rowY(r), colS(col), Material.Neon);
        for (let c = 1; c < cols - 1; c++) put(wall.u(1, 1), rowY(STOREY_ROWS), colS(c), Material.Neon);
    };
}
