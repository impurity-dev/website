import { FINE, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type AlleyProps = {
    /** Which side of its street it is cut into: +1 or -1. */
    side: 1 | -1;
    wide: number;
    /** How deep, back from the street's wall. */
    deep: number;
    high: number;
    /** The height its paving comes to. */
    paved: number;
    /** No light in it: past `seen` it is void. */
    unlit?: boolean;
    /** How far into an unlit one its walls can still be made out. */
    seen?: number;
};

/**
 * A dead end cut into a street's buildings, roofed and closed at the back: floor, walls, ceiling, the far end
 * (dark, patched with brick) and a frame round the mouth. Its mouth is at the position: the street's wall
 * line at the first axis, the floor at the second, its near side at the third.
 */
export class Alley implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: AlleyProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    emit = (put: Put) => {
        const { side, wide, deep, high, paved, unlit = false, seen = 0 } = this.props;
        const [wall, floor, s0] = this.at.position;
        const into = (d: number) => wall + side * d;
        const s1 = s0 + wide;
        const top = floor + high;
        const brick = (i: number, j: number) => ((i * 7 + j * 3) % 11 < 3 ? Material.Concrete : Material.Trim);
        const face = (d: number, i: number, j: number) => (unlit && d > seen ? Material.Void : brick(i, j));
        for (let d = FINE / 2, i = 0; d < deep; d += FINE, i++) {
            for (let y = floor + FINE / 2, j = 0; y < top; y += FINE, j++) for (const s of [s0 + FINE / 2, s1 - FINE / 2]) put(into(d), y, s, face(d, i, j));
            for (let s = s0 + FINE / 2; s < s1; s += FINE) {
                put(into(d), top - FINE / 2, s, unlit ? Material.Void : Material.Trim);
                for (let y = floor + FINE / 2; y < paved; y += FINE) put(into(d), y, s, unlit && d > seen ? Material.Void : Material.Asphalt);
            }
        }
        for (let s = s0 + FINE / 2, i = 0; s < s1; s += FINE, i++)
            for (let y = paved + FINE / 2, j = 0; y < top; y += FINE, j++) put(into(deep - FINE / 2), y, s, face(deep, j, i));
        const frame = unlit ? Material.Trim : Material.Metal;
        for (let y = floor + FINE / 2; y < top + FINE; y += FINE) for (const s of [s0 - FINE / 2, s1 + FINE / 2]) put(into(FINE / 2), y, s, frame);
        for (let s = s0; s < s1; s += FINE) put(into(FINE / 2), top + FINE / 2, s + FINE / 2, frame);
    };
}
