import { putter, type Building } from '#lib/engine/voxels/facade';
import type { Blocks } from '#lib/engine/voxels/town';
import { LampPost } from '#lib/environment/compound/lamp-post/lamp-post';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';
import { Frontage } from './building';

export type RowProps = {
    buildings: readonly Building[];
    /** Where each stands: its front's line across its street, from its side (+1 or -1). */
    faces: { readonly plus: number; readonly minus: number };
    /** How far in front of a front its lamps stand. */
    lampBack: number;
};

/** How tall a lamp post is, and the height a block's lamps are lit to. */
const POST = 9;
const LIT = 10;

/** A row of buildings and a lamp before every other one. Its floor is at the position's second axis. */
export class Row implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: RowProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    /** Each building, in full. */
    emit = (blocks: Blocks) => {
        const floor = this.at.position[1];
        for (const b of this.props.buildings) Frontage.of(b, { floor, face: b.side > 0 ? this.props.faces.plus : this.props.faces.minus }).emit(blocks);
        this.lamps(blocks);
    };

    /** A lamp before every other building: its pole at the back of the walk, its arm out over the way. */
    lamps = (blocks: Blocks) => {
        const floor = this.at.position[1];
        const { buildings, faces, lampBack } = this.props;
        buildings.forEach((b, i) => {
            if (i % 2) return;
            const post = new LampPost({ side: b.side, high: POST });
            post.place(at([b.side * ((b.side > 0 ? faces.plus : faces.minus) - lampBack), floor, (b.s0 + b.s1) / 2]));
            post.emit(putter(blocks, b.seed, floor + LIT, floor));
        });
    };
}
