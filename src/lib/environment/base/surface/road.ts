import { FINE, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type RoadProps = {
    /** How far it reaches either side of its middle. */
    reach: number;
    /** How far it runs along the third axis. */
    long: number;
    /** Where a crossing is, as the start and end along the third axis. */
    crossing: readonly [number, number];
    /** Drain covers, each as `[along, across]`. */
    covers: readonly (readonly [number, number])[];
};

/** Wet asphalt between two kerbs: a broken line down its middle, a crossing, the odd drain cover. Its middle at the position. */
export class Road implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: RoadProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    emit = (put: Put) => {
        const { reach, long, crossing, covers } = this.props;
        const [centre, y, start] = this.at.position;
        for (let s = start + FINE / 2; s < start + long; s += FINE) {
            for (let u = -reach + FINE / 2; u < reach; u += FINE) {
                const middle = Math.abs(u) < FINE / 2 + 1e-6 && Math.floor((s - start) / 3) % 2 === 0;
                const zebra = s > crossing[0] && s < crossing[1] && Math.abs(u) < reach - 1.5 && Math.floor((u + reach) / 1.5) % 2 === 0;
                const cover = covers.some(([cs, cu]) => Math.abs(s - cs) < 1.5 && Math.abs(u - cu) < 1.5);
                put(centre + u, y, s, cover ? Material.Trim : middle || zebra ? Material.Paint : Material.Asphalt);
            }
        }
    };
}
