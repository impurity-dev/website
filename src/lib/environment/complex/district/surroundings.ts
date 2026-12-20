/**
 * What stands round a place: the same grown things as the city's far country, so that no place
 * is a model on a table. Spires whose tops are lost, masses adrift overhead, and strands hung
 * between them, all well outside the ground the camera and the objects use.
 *
 * Pure: a clearing in, cells out.
 */
import type { Random } from '#lib/engine/voxels/shapes';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';
import { floating, spire, tendril, type Cell } from '#lib/engine/voxels/lattice/lattice';

export type SurroundingsProps = {
    /** Nothing grows nearer the middle than this. */
    radius: number;
};

const SURROUNDINGS = {
    spires: 26,
    floats: 16,
    /** How far out the farthest stand, in radii. */ reach: 2.4
} as const;

/** The country round a clearing, put at its middle (the position's first and third axes, in world units). */
export class Surroundings implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: SurroundingsProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    cells = (random: Random): Cell[] => grow(this.at.position[0], this.at.position[2], this.props.radius, random);
}

const grow = (x: number, z: number, radius: number, random: Random): Cell[] => {
    const out: Cell[] = [];
    const around = (i: number, of: number, from: number, to: number) => {
        const angle = ((i + random() * 0.7) / of) * Math.PI * 2;
        const d = radius * (from + random() * (to - from));
        return [x + Math.cos(angle) * d, z + Math.sin(angle) * d] as const;
    };
    for (let i = 0; i < SURROUNDINGS.spires; i++) {
        const [sx, sz] = around(i, SURROUNDINGS.spires, 1.35, SURROUNDINGS.reach);
        const girth = 6 + random() * 8;
        out.push(
            ...spire({
                x: sx,
                z: sz,
                y0: -45,
                height: 110 + random() * 130,
                radius: girth,
                // leaning outward, so that none of them comes back over the clearing
                lean: [((sx - x) / radius) * 9, ((sz - z) / radius) * 9],
                bend: 2 + random() * 4,
                bulges: { count: 1 + Math.floor(random() * 3), amount: 0.25 },
                core: 2.4,
                seed: random()
            })
        );
    }
    for (let i = 0; i < SURROUNDINGS.floats; i++) {
        const [fx, fz] = around(i, SURROUNDINGS.floats, 1.2, SURROUNDINGS.reach);
        const y = 55 + random() * 90;
        const size = 7 + random() * 11;
        const seed = random();
        out.push(...floating({ x: fx, y, z: fz, radius: size, seed }));
        if (i % 2 === 0)
            out.push(
                ...tendril({
                    from: [fx, y - size * 0.5, fz],
                    to: [fx + (fx - x) * 0.18, -30, fz + (fz - z) * 0.18],
                    sag: 4,
                    seed
                })
            );
    }
    return out;
};
