import { box, FINE, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import { LampPost } from '#lib/environment/compound/lamp-post/lamp-post';
import type { Anchored, Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type PlazaProps = {
    /** Half its width along the first and the third axis. */
    half: number;
    /** How tall the lamp at each corner is. */
    lamp: number;
    /** How high the plinth in the middle stands; 0 leaves the middle open. */
    plinth: number;
};

/** How thick the paving is, and the plinth's half width. */
const SLAB = FINE;
const FOOT = 1.5;

/**
 * An open square: flat stone paving edged in trim, a lamp at each corner with its arm over the square, and
 * an optional plinth in the middle. Its middle, at floor level, is the position. Named place: `centre`.
 */
export class Plaza implements Placeable, Anchored {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: PlazaProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    anchor = (name: string): Transform => {
        const [u, floor, s] = this.at.position;
        if (name === 'centre') return at([u, floor + SLAB + this.props.plinth, s]);
        throw new Error(`no anchor '${name}'`);
    };

    emit = (put: Put) => {
        const { half, lamp, plinth } = this.props;
        const [u, floor, s] = this.at.position;
        box(put, [u - half, u + half], [floor, floor + SLAB], [s - half, s + half], Material.Stone);
        const edge = (a: [number, number], b: [number, number]) => box(put, a, [floor + SLAB, floor + SLAB + FINE / 2], b, Material.Trim);
        edge([u - half, u + half], [s - half, s - half + FINE / 2]);
        edge([u - half, u + half], [s + half - FINE / 2, s + half]);
        edge([u - half, u - half + FINE / 2], [s - half, s + half]);
        edge([u + half - FINE / 2, u + half], [s - half, s + half]);
        for (const side of [1, -1] as const)
            for (const along of [1, -1]) {
                const post = new LampPost({ side, high: lamp });
                post.place(at([u + side * (half - FINE), floor + SLAB, s + along * (half - FINE)]));
                post.emit(put);
            }
        if (plinth > 0) box(put, [u - FOOT, u + FOOT], [floor + SLAB, floor + SLAB + plinth], [s - FOOT, s + FOOT], Material.Concrete);
    };
}
