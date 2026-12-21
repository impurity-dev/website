import { FINE, STOREY_ROWS, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';
import type { WallLine } from './wall-line';

export type BalconyProps = {
    wall: WallLine;
    storey: number;
    /** The first and last fine column of its slab. */
    from: number;
    to: number;
};

/** A balcony: a slab two cubes out from the wall and a rail. The floor is at the position's second axis, the wall's first column at its third. */
export class Balcony implements Placeable {
    private at: Transform = at([0, 0, 0]);

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    constructor(private readonly props: BalconyProps) {}

    emit = (put: Put) => {
        const { wall, storey, from, to } = this.props;
        const [, floor, s0] = this.at.position;
        const base = storey * STOREY_ROWS;
        const rowY = (r: number) => floor + (r + 0.5) * FINE;
        for (let c = from; c <= to; c++) {
            const s = s0 + (c + 0.5) * FINE;
            for (let d = 1; d <= 2; d++) put(wall.u(storey, d), rowY(base), s, Material.Stone);
            put(wall.u(storey, 2), rowY(base + 2), s, Material.Metal);
            if (c === from || c === to || c % 2 === 0) put(wall.u(storey, 2), rowY(base + 1), s, Material.Metal);
        }
    };
}
