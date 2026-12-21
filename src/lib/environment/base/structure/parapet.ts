import { FINE, STOREY_ROWS, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';
import type { WallLine } from './wall-line';

export type ParapetProps = {
    wall: WallLine;
    storeys: number;
    cols: number;
};

/** The low wall along the front of a roof, capped. The floor is at the position's second axis, the wall's first column at its third. */
export class Parapet implements Placeable {
    private at: Transform = at([0, 0, 0]);

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    constructor(private readonly props: ParapetProps) {}

    emit = (put: Put) => {
        const { wall, storeys, cols } = this.props;
        const [, floor, s0] = this.at.position;
        const top = floor + storeys * STOREY_ROWS * FINE;
        const u = wall.u(storeys - 1);
        for (let c = 0; c < cols; c++) {
            const s = s0 + (c + 0.5) * FINE;
            put(u, top + FINE / 2, s, Material.Stone);
            put(u, top + FINE * 1.5, s, c % 4 ? Material.Stone : Material.Trim);
        }
    };
}
