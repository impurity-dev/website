import { box, FINE, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type WaterTankProps = {
    /** How wide it is, from its middle. */
    radius: number;
};

/** A water tank: a ring of cubes on four legs, capped. Its foot is at the position (the middle of its legs). */

export class WaterTank implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: WaterTankProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    emit = (put: Put) => {
        const { radius } = this.props;
        const [u, top, s] = this.at.position;
        for (let y = top + 3; y < top + 8; y += FINE)
            for (let a = 0; a < Math.PI * 2; a += FINE / radius) {
                const ring = y < top + 3 + FINE || y > top + 7.5 - FINE;
                put(u + Math.cos(a) * radius, y, s + Math.sin(a) * radius, ring ? Material.Trim : Material.Metal);
            }
        box(put, [u - radius, u + radius], [top + 7.5, top + 8.25], [s - radius, s + radius], Material.Metal);
        for (const [du, ds] of [
            [-1.5, -1.5],
            [1.5, -1.5],
            [-1.5, 1.5],
            [1.5, 1.5]
        ])
            for (let y = top; y < top + 3; y += FINE) put(u + du, y, s + ds, Material.Trim);
    };
}
