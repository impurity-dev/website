import { FINE, STOREY_ROWS, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';
import type { WallLine } from './wall-line';

export type AirConditionerProps = {
    wall: WallLine;
    storey: number;
    /** The fine column of its left edge. */
    col: number;
};

/** An air conditioner hung off a wall, two cubes square and two deep. The floor is at the position's second axis, the wall's first column at its third. */
export class AirConditioner implements Placeable {
    private at: Transform = at([0, 0, 0]);

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    constructor(private readonly props: AirConditionerProps) {}

    emit = (put: Put) => {
        const { wall, storey, col } = this.props;
        const [, floor, s0] = this.at.position;
        const base = storey * STOREY_ROWS;
        for (let dc = 0; dc < 2; dc++)
            for (let dr = 0; dr < 2; dr++)
                for (let d = 1; d <= 2; d++)
                    put(wall.u(storey, d), floor + (base + dr + 0.5) * FINE, s0 + (col + dc + 0.5) * FINE, d === 2 && dr === 0 ? Material.Trim : Material.Metal);
    };
}
