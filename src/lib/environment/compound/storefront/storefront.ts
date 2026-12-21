import { FINE, STOREY_ROWS, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { WallLine } from '#lib/environment/base/structure/wall-line';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type StorefrontProps = {
    wall: WallLine;
    cols: number;
    /** What fills it: shop glass (warm and cool lit panes under an awning) or a shutter. */
    shop: 'glass' | 'shutter';
    /** Varies which panes are warm, so no two shops alike. */
    storeys: number;
};

/** The ground storey of a wall: a shopfront between pilasters under a lintel, and over glass an awning sloping out. The floor is at the position's second axis, the wall's first column at its third. */
export class Storefront implements Placeable {
    private at: Transform = at([0, 0, 0]);

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    constructor(private readonly props: StorefrontProps) {}

    emit = (put: Put) => {
        const { wall, cols, shop, storeys } = this.props;
        const [, floor, s0] = this.at.position;
        const rowY = (r: number) => floor + (r + 0.5) * FINE;
        const u = wall.u(0);
        for (let c = 0; c < cols; c++) {
            const s = s0 + (c + 0.5) * FINE;
            const pilaster = c < 2 || c >= cols - 2;
            for (let r = 0; r < STOREY_ROWS; r++) {
                const y = rowY(r);
                if (pilaster || r >= 10) {
                    put(u, y, s, r === 10 || pilaster ? Material.Stone : Material.Concrete);
                    continue;
                }
                if (shop === 'shutter') {
                    put(u + wall.side * FINE, y, s, r % 2 ? Material.Awning : Material.Trim);
                } else {
                    const mullion = (c - 2) % 5 === 0 || r === 0 || r === 9;
                    if (mullion) put(u, y, s, Material.Trim);
                    else put(u + wall.side * FINE, y, s, (c + storeys) % 3 ? Material.Warm : Material.Cool);
                }
            }
        }
        if (shop === 'glass') for (let c = 2; c < cols - 2; c++) for (let d = 1; d <= 3; d++) put(wall.u(0, d), rowY(10) + 0.5 - d * 0.35, s0 + (c + 0.5) * FINE, Material.Awning);
    };
}
