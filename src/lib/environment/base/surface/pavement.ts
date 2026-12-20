import { box, FINE, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type PavementProps = {
    /** The edge of the ground it lies against, along the first axis (a wall line), and which way from the middle it is: +1 or -1. */
    wall: number;
    side: 1 | -1;
    /** How wide it is, from the wall in. */
    wide: number;
    /** The height of its top, and how far along the third axis it runs. */
    top: number;
    from: number;
    to: number;
};

/** A raised stone walk, kerbed on the side toward the middle. Its foot is at the position's second axis. */
export class Pavement implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: PavementProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    emit = (put: Put) => {
        const { wall, side, wide, top, from, to } = this.props;
        const floor = this.at.position[1];
        const [u0, u1] = side > 0 ? [wall - wide, wall] : [-wall, -wall + wide];
        box(put, [u0, u1], [floor, top], [from, to], Material.Stone);
        const kerb = side > 0 ? u0 : u1 + FINE;
        box(put, [kerb - FINE, kerb], [floor, top], [from, to], Material.Trim);
    };
}
