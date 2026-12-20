import { box, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type VendingMachineProps = {
    /** Which way it faces along the first axis: +1 or -1 (its back is against a wall that way). */
    side: 1 | -1;
};

/** A vending machine: its back at the position's first axis, its foot at the second, its left edge at the third. */
export class VendingMachine implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: VendingMachineProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    /** Its cubes: the metal case, the lit face, the buttons and the slot. */
    emit = (put: Put) => {
        const { side } = this.props;
        const [u, y, s] = this.at.position;
        box(put, [u, u - side * 1.5], [y, y + 6], [s, s + 2.25], Material.Metal);
        // the lit face, the buttons and the slot
        box(put, [u - side * 1.5, u - side * 2.25], [y + 2.25, y + 5.25], [s + 0.375, s + 1.875], Material.Screen);
        box(put, [u - side * 1.5, u - side * 2.25], [y + 0.75, y + 1.5], [s + 0.375, s + 1.875], Material.Trim);
    };
}
