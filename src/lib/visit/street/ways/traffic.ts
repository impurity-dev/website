/**
 * The cars in the town along the way in: two roads on the city's side of the line, a lane each
 * way, bent as the line is. Pure.
 */
import { rng } from '#lib/engine/shared/rng';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import type { Mover, Part } from '#lib/engine/voxels/movers';
import { Material } from '#lib/engine/voxels/town';
import { FLOOR, LINE, RAIL, STREET_FRAME } from '#lib/visit/street/layout';
import { onLine } from './line';

/** The roads: how far from the line toward the city, how far each lane is from a road's middle, and how many cars to a lane. */
export const ROADS = { from: [33, 57], lane: 1.5, cars: 24 } as const;

/** A small car: its body in its own colour, glass over it, lamps front and back. */
export const CAR: readonly Part[] = [
    { at: [0, 0.8, 0], size: [4.2, 1, 2.1], material: Material.Awning },
    { at: [-0.3, 1.7, 0], size: [2.2, 0.9, 1.9], material: Material.Glass },
    { at: [2.15, 0.8, 0], size: [0.2, 0.45, 1.8], material: Material.Screen },
    { at: [-2.15, 0.85, 0], size: [0.2, 0.4, 1.8], material: Material.TailLight }
];

export const townCars = (): Mover[] => {
    const random = rng(41);
    return ROADS.from.flatMap((road) =>
        ([1, -1] as const).flatMap((way) => {
            const s = RAIL.s - road + way * ROADS.lane;
            const points: Vec3Tuple[] = [];
            for (let u = LINE.tunnel + 12; u < LINE.start + 150; u += 24) {
                const [bu, , bs] = onLine([u, FLOOR, s]);
                points.push(STREET_FRAME.at([bu, FLOOR, bs]));
            }
            if (way < 0) points.reverse();
            const long = LINE.start + 150 - LINE.tunnel - 12;
            const speed = 9 + random() * 7;
            // one lane, one pace: nobody drives through anybody
            return Array.from({ length: ROADS.cars }, (_, i) => ({
                way: points,
                speed,
                from: ((i + random() * 0.7) / ROADS.cars) * long,
                seed: random(),
                parts: CAR
            }));
        })
    );
};
