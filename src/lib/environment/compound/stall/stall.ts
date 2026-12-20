import { box, FINE, type Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import type { Anchored, Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type StallProps = {
    /** Which way it faces along the first axis: +1 or -1 (its back is against a wall that way). */
    side: 1 | -1;
    /** How far it runs along the third axis. */
    long: number;
};

/** A food stall against a wall: its back at the position's first axis, its floor at the second, its start at the third. */
export class Stall implements Placeable, Anchored {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: StallProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    /** Named places on it: `counter` (the middle of the top of the counter) and `awning` (the middle of its outer edge). */
    anchor = (name: string): Transform => {
        const { side, long } = this.props;
        const [wall, floor, s0] = this.at.position;
        const out = (d: number) => wall - side * d;
        if (name === 'counter') return at([out(5), floor + 3.75, s0 + long / 2]);
        if (name === 'awning') return at([out(7), floor + 10 - 7 * 0.35, s0 + long / 2]);
        throw new Error(`no anchor '${name}'`);
    };

    /** Its cubes: the counter, the back, the awning and curtain, the poles and stools, the lanterns. */
    emit = (put: Put) => {
        const { side, long } = this.props;
        const [wall, floor, s0] = this.at.position;
        const s1 = s0 + long;
        const out = (d: number) => wall - side * d;
        // the counter, lit warm under its top
        box(put, [out(4.5), out(5.25)], [floor, floor + 3], [s0, s1], Material.Trim);
        box(put, [out(4.5), out(5.25)], [floor + 2.25, floor + 3], [s0, s1], Material.Warm);
        box(put, [out(3.75), out(6)], [floor + 3, floor + 3.75], [s0, s1], Material.Stone);
        // the back: shelves and a pot, dark under the awning
        box(put, [out(0), out(1.5)], [floor, floor + 7], [s0, s1], Material.Metal);
        box(put, [out(1.5), out(2.25)], [floor + 3.75, floor + 5.25], [s0 + 2, s0 + 4], Material.Metal);
        // the awning, sloping out over the street, and the curtain hanging from its edge
        for (let d = 0; d <= 7; d += FINE) for (let s = s0 - 0.75; s <= s1 + 0.75; s += FINE) put(out(d), floor + 10 - d * 0.35, s, Material.Awning);
        for (let s = s0; s <= s1; s += FINE * 2) for (let y = floor + 6.5; y < floor + 7.6; y += FINE) put(out(7), y, s, Material.Awning);
        // its poles, and stools along the counter
        for (const s of [s0 - 0.5, s1 + 0.5]) box(put, [out(7), out(7.75)], [floor, floor + 7.6], [s, s + FINE], Material.Metal);
        for (let s = s0 + 1; s < s1; s += 2.5) {
            box(put, [out(6.75), out(7.5)], [floor, floor + 2.25], [s, s + FINE], Material.Metal);
            box(put, [out(6.4), out(7.9)], [floor + 2.25, floor + 3], [s - 0.375, s + 1.125], Material.Trim);
        }
        // lanterns under the awning
        for (let s = s0 + 1; s < s1; s += 3) {
            put(out(6), floor + 7.5, s, Material.Lantern);
            put(out(6), floor + 8.25, s, Material.Lantern);
        }
    };
}
