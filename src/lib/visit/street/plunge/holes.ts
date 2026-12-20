/**
 * Holes opening in the road as the city wakes, and what comes up out of them: a thick tentacle
 * rising from the dark under the street. They stand clear of every way walked (a test walks them),
 * each a square of four slabs of the road, so what falls out of them falls as the street does
 * (`alive.ts`). Pure; the `town` shader mirrors the numbers (a test keeps them equal).
 */
import { rng } from '#lib/core/data/rng';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { FINE, FLOOR } from '#lib/visit/street/layout';

/** Each hole's middle: `s` along the street and `u` across it (where four slabs meet). */
export const HOLES: readonly { s: number; u: number }[] = [
    { s: 288, u: -9 },
    { s: 282, u: 6 },
    { s: 252, u: -6 },
    { s: 147, u: 6 },
    { s: 126, u: -6 },
    { s: 108, u: 6 },
    { s: 96, u: -6 },
    { s: 72, u: -6 }
];

/**
 * A hole's half width; how long after the city is alive there it opens; how long its tentacle
 * takes to rise; how deep it starts and how high over the floor it stands; how far it writhes.
 */
export const HOLE_SHAPE = {
    half: 3,
    after: 0.8,
    rise: 2.2,
    deep: 12,
    tall: 15,
    writhe: 1.1
} as const;

/** Whether `u`, `s` is over a hole. */
export const overHole = (u: number, s: number) => HOLES.some((h) => Math.abs(u - h.u) < HOLE_SHAPE.half && Math.abs(s - h.s) < HOLE_SHAPE.half);

/** A tentacle out of each hole: thick at its root far under the road, thinning to its tip. */
export const grasping = (blocks: Blocks) =>
    HOLES.forEach(({ s, u }, i) => {
        const random = rng(500 + i);
        const [phase, lean] = [random() * 6.28, random() * 6.28];
        // which hole it is, for the shader
        const seed = (i + 0.5) / 16;
        const from = FLOOR - HOLE_SHAPE.deep;
        const long = HOLE_SHAPE.deep + HOLE_SHAPE.tall;
        for (let y = from; y < from + long; y += FINE) {
            const t = (y - from) / long;
            const radius = 1.5 * (1 - t) + 0.3;
            const bend = 1.4 * Math.sin(t * 8 + phase) * t;
            const [cu, cs] = [u + Math.cos(lean) * bend, s + Math.sin(lean) * bend];
            for (let du = -radius; du <= radius; du += FINE)
                for (let ds = -radius; ds <= radius; ds += FINE) if (du * du + ds * ds <= radius * radius) blocks.add(cu + du, y, cs + ds, FINE, Material.Grasp, seed, t);
        }
    });
