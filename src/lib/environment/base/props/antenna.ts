import { FINE, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type AntennaProps = {
    /** How tall it is. */
    high: number;
};

/** A mast with crossbars on its upper half and a neon tip. Its foot is at the position. */

export class Antenna implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: AntennaProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    emit = (put: Put) => {
        const { high } = this.props;
        const [u, top, s] = this.at.position;
        for (let y = top; y < top + high; y += FINE / 2) put(u, y, s, Material.Metal, FINE / 2);
        for (let y = top + high * 0.5; y < top + high; y += 2.5) for (let d = -1.5; d <= 1.5; d += FINE / 2) put(u, y, s + d, Material.Metal, FINE / 2);
        put(u, top + high, s, Material.Neon, FINE / 2);
    };
}
