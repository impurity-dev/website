/**
 * What goes over the street: hover cars crossing above the roofs, delivery drones lower down with
 * adverts slung under them, and a flock of birds wheeling. Boxes that go about as movers do.
 * Pure and seeded.
 */
import { rng } from '#lib/core/data/rng';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Spot } from '#lib/engine/effects/light/spotlights';
import { moverAt, type Mover, type Part } from '#lib/engine/voxels/figures/movers';
import { Material } from '#lib/engine/voxels/town';
import { FLOOR, LENGTH, streetPoint } from '#lib/visit/street/layout';

/** A hover car: a hull, a glass cab, lamps fore and aft, a glow underneath. */
export const CAR: readonly Part[] = [
    { at: [0, 0, 0], size: [6, 1.4, 3], material: Material.Metal },
    { at: [-0.4, 1.1, 0], size: [3, 1, 2.6], material: Material.Glass },
    { at: [3.05, 0, 0], size: [0.2, 0.7, 2.4], material: Material.Screen },
    { at: [-3.05, 0.1, 0], size: [0.2, 0.6, 2.4], material: Material.TailLight },
    { at: [0, -0.8, 0], size: [4, 0.2, 1.8], material: Material.Neon }
];

/** A drone, its rotors beating, an advert hung under it. */
export const DRONE: readonly Part[] = [
    { at: [0, 0, 0], size: [1.4, 0.5, 1.4], material: Material.Metal },
    { at: [0.75, 0, 0], size: [0.15, 0.25, 0.5], material: Material.TailLight },
    ...[-1.1, 1.1].flatMap((right) =>
        [-1.1, 1.1].map((ahead): Part => ({
            at: [ahead, 0.4, right],
            size: [1, 0.12, 0.25],
            material: Material.Trim,
            swing: { axis: 'up', reach: 0.08, phase: ahead + right }
        }))
    ),
    { at: [0, -1.9, 0], size: [0.2, 2.4, 2.8], material: Material.Billboard }
];

const BIRD: readonly Part[] = [
    { at: [0, 0, 0], size: [0.9, 0.3, 0.3], material: Material.Trim },
    ...[-0.55, 0.55].map((right): Part => ({
        at: [0, 0, right],
        size: [0.45, 0.12, 0.8],
        material: Material.Trim,
        swing: { axis: 'up', reach: 0.4, phase: 0 }
    }))
];

/** A straight way across or along, in the street's own measures; its ends are out of sight. */
const line = (from: [number, number], to: [number, number], y: number): Vec3Tuple[] => [streetPoint(from[0], from[1], FLOOR + y), streetPoint(to[0], to[1], FLOOR + y)];

const fly = (way: Vec3Tuple[], speed: number, from: number, seed: number, parts: readonly Part[]): Mover => ({ way, speed, from, seed, parts, bob: 0.5, gait: 14 });

export const hoverCars = (): Mover[] => {
    const random = rng(71);
    return [
        // across the street, high over it
        ...[40, 76, 112, 158, 196].map((s, i) => {
            const way = i % 2 ? 1 : -1;
            const y = 52 + (i % 3) * 16;
            return fly(line([s, -150 * way], [s, 150 * way], y), 24 + random() * 14, random() * 300, random(), CAR);
        }),
        // and along it
        ...[-6, 7].map((u, i) => fly(line(i ? [-60, u] : [LENGTH + 80, u], i ? [LENGTH + 80, u] : [-60, u], 62 + i * 14), 30, random() * 300, random(), CAR))
    ];
};

export const drones = (): Mover[] => {
    const random = rng(73);
    return [-5, 6].flatMap((u, lane) =>
        [0, 1, 2].map((i) => {
            const [near, far] = [44, LENGTH - 6];
            const way = lane ? line([near, u], [far, u], 24 + i * 1.5) : line([far, u], [near, u], 21 + i * 1.5);
            return fly(way, 7 + lane * 2, ((i + random() * 0.5) / 3) * (far - near), random(), DRONE);
        })
    );
};

/** The birds, wheeling over the long end of the street. */
export const birds = (): Mover[] => {
    const ring = Array.from({ length: 49 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        return streetPoint(128 + Math.sin(a) * 34, Math.cos(a) * 11, FLOOR + 40);
    });
    return Array.from({ length: 9 }, (_, i) => ({
        way: ring,
        speed: 13,
        from: i * 2.3 + (i % 3),
        seed: i / 9,
        parts: BIRD,
        bob: 1.6,
        gait: 11
    }));
};

/** The light the nearest cars and drones throw down as they go by. */
export const flyingLights = (flyers: readonly Mover[], time: number, eye: Vec3Tuple): Spot[] =>
    flyers
        .map((m) => moverAt(m, time))
        .map(({ at, heading }) => ({
            at: [at[0] + heading[0] * 8, at[1] - 9, at[2] + heading[1] * 8] as Vec3Tuple,
            radius: 30,
            colour: [0.5, 0.65, 0.9] as [number, number, number]
        }))
        .sort((a, b) => Math.hypot(a.at[0] - eye[0], a.at[2] - eye[2]) - Math.hypot(b.at[0] - eye[0], b.at[2] - eye[2]))
        .slice(0, 3);
