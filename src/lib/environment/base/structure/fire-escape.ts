import { FINE, STOREY_ROWS, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';
import type { WallLine } from './wall-line';

export type FireEscapeProps = {
    wall: WallLine;
    storey: number;
    /** The first and last fine column of its landing. */
    from: number;
    to: number;
};

/** A fire escape's landing at one storey: a platform three cubes out, a rail, and a ladder down to the landing below. The floor is at the position's second axis, the wall's first column at its third. */
export class FireEscape implements Placeable {
    private at: Transform = at([0, 0, 0]);

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    constructor(private readonly props: FireEscapeProps) {}

    emit = (put: Put) => {
        const { wall, storey, from, to } = this.props;
        const [, floor, s0] = this.at.position;
        const base = storey * STOREY_ROWS;
        const rowY = (r: number) => floor + (r + 0.5) * FINE;
        const colS = (c: number) => s0 + (c + 0.5) * FINE;
        for (let c = from; c <= to; c++) {
            const s = colS(c);
            for (let d = 1; d <= 3; d++) put(wall.u(storey, d), rowY(base), s, Material.Metal);
            put(wall.u(storey, 3), rowY(base + 3), s, Material.Metal);
            if (c % 3 === 0) {
                put(wall.u(storey, 3), rowY(base + 1), s, Material.Metal);
                put(wall.u(storey, 3), rowY(base + 2), s, Material.Metal);
            }
        }
        // the ladder runs down to the landing below, a rung a row
        for (let i = 1; i < STOREY_ROWS; i++) put(wall.u(storey, 2), rowY(base - i), colS(to - 1 - Math.floor(i / 2)), Material.Trim);
    };
}
