import { COARSE, STOREY_ROWS, FINE, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type SideWindowsProps = {
    side: 1 | -1;
    /** The wall's line, from the middle of the street. */
    face: number;
    storeys: number;
    /** How deep the building is, back from its front. */
    depth: number;
    /** From and to along the street. */
    span: readonly [number, number];
};

/** Rows of coarse windows on a building's two sides, a storey apart: so a side seen over a lower neighbour is a building's and not a blank wall. The floor is at the position's second axis. */
export class SideWindows implements Placeable {
    private at: Transform = at([0, 0, 0]);

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    constructor(private readonly props: SideWindowsProps) {}

    emit = (put: Put, random: () => number) => {
        const { side, face, storeys, depth, span } = this.props;
        const floor = this.at.position[1];
        for (let k = 1; k < storeys; k++)
            for (let d = 3; d < depth - 2; d += 3)
                for (const s of [span[0] + COARSE / 2, span[1] - COARSE / 2]) {
                    const r = random();
                    const glass = r < 0.25 ? Material.Warm : r < 0.32 ? Material.Cool : Material.Glass;
                    for (const dy of [3.75, 5.25]) put(side * (face + d), floor + (k * STOREY_ROWS + 0.5) * FINE + dy, s, glass, COARSE);
                }
    };
}
