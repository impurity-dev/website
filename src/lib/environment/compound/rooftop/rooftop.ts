import type { Put } from '#lib/engine/voxels/facade';
import { Antenna } from '#lib/environment/base/props/antenna';
import { Dish } from '#lib/environment/base/props/dish';
import { Planter } from '#lib/environment/base/props/planter';
import { WaterTank } from '#lib/environment/base/props/water-tank';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type RooftopProps = {
    side: 1 | -1;
    /** How deep the roof is, back from the front. */
    depth: number;
    /** How long it is along the street. */
    long: number;
    tank: boolean;
    antenna: boolean;
    dish: boolean;
};

/**
 * What stands on a roof: a water tank on legs, an antenna, a dish and two boxes of plant, where the
 * `random` puts them. Its front corner at the roof is at the position (the wall's line, the roof's height, the start along the street).
 */
export class Rooftop implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: RooftopProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    emit = (put: Put, random: () => number) => {
        const { side, depth, long, tank, antenna, dish } = this.props;
        const [face, top, s0] = this.at.position;
        const roofAt = (du: number, ds: number) => at([side * (face + du), top, s0 + ds]);
        if (tank) {
            const found = new WaterTank({ radius: 2.2 });
            found.place(roofAt(depth * 0.6, long * (0.3 + random() * 0.4)));
            found.emit(put);
        }
        if (antenna) {
            const mast = new Antenna({ high: 8 + random() * 10 });
            mast.place(roofAt(depth * 0.3, long * 0.8));
            mast.emit(put);
        }
        if (dish) {
            const plate = new Dish({ side });
            plate.place(roofAt(depth * 0.75, long * 0.15 + 2));
            plate.emit(put);
        }
        for (let i = 0; i < 2; i++) {
            if (random() < 0.4) continue;
            const box = new Planter({ side });
            box.place(roofAt(2 + random() * (depth - 6), 2 + random() * (long - 6)));
            box.emit(put);
        }
    };
}
