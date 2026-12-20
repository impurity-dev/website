/**
 * The small life at ground level besides the crowd: cats up on the vending machines with their
 * tails going, and wet paper turning over along the road. Pure and seeded.
 */
import { rng } from '#lib/core/data/rng';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Mover, Part } from '#lib/engine/voxels/figures/movers';
import { Material } from '#lib/engine/voxels/town';
import { HALF, PAVED, ROAD, streetPoint, VENDING } from '#lib/visit/street/layout';

const CAT: readonly Part[] = [
    { at: [0, 0.4, 0], size: [1.3, 0.75, 0.65], material: Material.Trim },
    { at: [0.75, 1, 0], size: [0.65, 0.6, 0.65], material: Material.Trim },
    ...[-0.2, 0.2].flatMap((right): Part[] => [
        { at: [0.75, 1.42, right], size: [0.2, 0.25, 0.2], material: Material.Trim },
        { at: [1.1, 1.05, right], size: [0.08, 0.12, 0.12], material: Material.Gold }
    ]),
    {
        at: [-0.8, 0.9, 0],
        size: [0.2, 1, 0.2],
        material: Material.Trim,
        swing: { axis: 'right', reach: 0.4, phase: 0 }
    }
];

const there = (s0: number, s1: number, u0: number, u1: number, y: number): Vec3Tuple[] => [
    streetPoint(s0, u0, y),
    streetPoint(s1, u0, y),
    streetPoint(s1, u1, y),
    streetPoint(s0, u1, y),
    streetPoint(s0, u0, y)
];

/** A cat sitting on top of a vending machine, looking out into the street. */
const cat = (i: number, seed: number): Mover => {
    const { s, side } = VENDING[i];
    const u = side * (HALF - 1.2);
    return {
        way: [streetPoint(s + 1.1, u, PAVED + 6), streetPoint(s + 1.1, u - side, PAVED + 6)],
        speed: 0,
        from: 0,
        seed,
        gait: 2.2,
        parts: CAT
    };
};

export const critters = (): Mover[] => {
    const random = rng(79);
    const paper: Mover[] = Array.from({ length: 10 }, (_, i) => {
        const side = i % 2 ? 1 : -1;
        const u = side * (4.5 + random() * 6);
        const s = 40 + random() * 140;
        return {
            way: there(s, s + 18, u, u + side * 2, ROAD + 0.15),
            speed: 1.5 + random() * 2.5,
            from: random() * 36,
            seed: random(),
            gait: 3,
            parts: [
                {
                    at: [0, 0.2, 0],
                    size: [0.6, 0.08, 0.45],
                    material: Material.Marble,
                    swing: { axis: 'up', reach: 0.2, phase: 0 }
                }
            ]
        };
    });
    return [cat(3, 0.2), cat(2, 0.7), ...paper];
};
