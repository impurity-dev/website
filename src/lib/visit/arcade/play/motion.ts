/**
 * What moves in the arcade's room, as cubes (owner, 2026-12-14: more movement): the claw's carriage,
 * cable and prongs on their loop, a ball and the flippers on each pinball table, a mirror ball
 * turning over the middle. A fixed number of cubes (`MOVERS`) each frame, so one skin holds them and
 * is told their matrices. Pure: the room's measures, from the time alone.
 */
import { Material, type Block, type MaterialId } from '#lib/engine/voxels/town';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { FINE } from '#lib/visit/arcade/look/arcade-build';
import { PINBALL, PINBALLS } from '#lib/visit/arcade/room/interior';
import { HALO, TUBE } from '#lib/visit/arcade/room/structure';

/** The claw's case, and its loop: seconds a round, and where it rests. */
export const CLAW = {
    x: [17.9, 21.1],
    z: [26.4, 29.6],
    /** The rail it hangs from, and how low it goes. */
    rail: 8.5,
    floor: 4.6,
    loop: 14,
    rest: [18.3, 26.8]
} as const;

const smooth = (t: number) => t * t * (3 - 2 * t);
const part = (t: number, from: number, to: number) => Math.min(Math.max((t - from) / (to - from), 0), 1);

/** Where the claw is `time` seconds in: over the case, how far down, how open, and whether it holds a prize. */
export const clawAt = (time: number) => {
    const u = (((time % CLAW.loop) + CLAW.loop) % CLAW.loop) / CLAW.loop;
    const [rx, rz] = CLAW.rest;
    // the prize it goes for, a little different each round
    const round = Math.floor(time / CLAW.loop);
    const goal: [number, number] = [
        CLAW.x[0] + 0.4 + ((round * 0.37) % 1) * (CLAW.x[1] - CLAW.x[0] - 0.8),
        CLAW.z[0] + 0.4 + ((round * 0.61 + 0.2) % 1) * (CLAW.z[1] - CLAW.z[0] - 0.8)
    ];
    const out = smooth(part(u, 0.1, 0.38));
    const back = smooth(part(u, 0.72, 0.95));
    const at = (a: number, b: number, k: number) => a + (b - a) * k;
    const along = out * (1 - back);
    const down = smooth(part(u, 0.38, 0.52)) * (1 - smooth(part(u, 0.6, 0.72)));
    const open = 1 - smooth(part(u, 0.5, 0.56)) * (1 - smooth(part(u, 0.95, 0.99)));
    return {
        x: at(rx, goal[0], along),
        z: at(rz, goal[1], along),
        y: at(CLAW.rail - 1.2, CLAW.floor, down),
        open,
        /** Held, once it has closed and until it lets go at the chute. */
        holds: u > 0.54 && u < 0.97
    };
};

/** The ball on table `i`, where on the playfield (across, along), by the time: a rolled zigzag. */
export const ballAt = (i: number, time: number): { a: number; d: number } => {
    const t = time * (0.55 + i * 0.13) + i * 2.3;
    const tri = (v: number) => Math.abs((((v % 2) + 2) % 2) - 1);
    const reach = PINBALL.width / 2 - 0.5;
    return {
        a: (tri(t * 1.7 + i) * 2 - 1) * reach,
        d: 0.9 + tri(t * 0.5) * (PINBALL.length - 3.2)
    };
};

/** How raised a table's flippers are (0..1): a quick flick every so often, each table out of step. */
export const flipAt = (i: number, time: number) =>
    smooth(part(((time * 0.9 + i * 0.37) % 1.6) / 1.6, 0.0, 0.12)) * (1 - smooth(part(((time * 0.9 + i * 0.37) % 1.6) / 1.6, 0.12, 0.3)));

/** The mirror ball hangs at the halo's middle. */
const BALL = { at: [HALO.at[0], 10.6, HALO.at[1]] as Vec3Tuple, radius: 0.9 };

/** How many cubes `movers` always returns. */
export const MOVERS = 13 + PINBALLS.length * 3 + 9;

const cube = (at: Vec3Tuple, size: number, material: MaterialId, seed: number, turn?: number): Block => ({
    at,
    size,
    material,
    along: 0.5,
    seed,
    turn
});

/** Every moving cube of the room at `time` (seconds). */
export const movers = (time: number): Block[] => {
    const out: Block[] = [];
    const claw = clawAt(time);
    // the carriage on its rail, the cable down to the hub, and four prongs opening and closing
    out.push(cube([claw.x, CLAW.rail, claw.z], FINE, Material.Neon, TUBE.pink));
    for (let k = 0; k < 6; k++) out.push(cube([claw.x, CLAW.rail - ((k + 1) / 7) * (CLAW.rail - claw.y), claw.z], FINE / 3, Material.Metal, 0.2));
    out.push(cube([claw.x, claw.y, claw.z], FINE / 2, Material.Metal, 0.2));
    for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
    ])
        out.push(cube([claw.x + dx * (0.25 + 0.45 * claw.open), claw.y - 0.3, claw.z + dz * (0.25 + 0.45 * claw.open)], FINE / 2, Material.Metal, 0.2));
    // the prize it holds, or one lying where it was dropped
    out.push(cube(claw.holds ? [claw.x, claw.y - 0.7, claw.z] : [CLAW.rest[0], 3.4, CLAW.rest[1]], FINE, Material.Warm, 0.8));
    // each pinball table: its ball, and two flippers flicking
    PINBALLS.forEach((p, i) => {
        const { a, d } = ballAt(i, time);
        const rise = (dd: number) => 2.6 + (dd / PINBALL.length) * 1.6;
        out.push(cube([p.at[0] + d, rise(d) + 0.55, p.at[1] - a], FINE / 2, Material.Cool, 0.5));
        const flick = flipAt(i, time);
        for (const side of [-1, 1])
            out.push(cube([p.at[0] + 0.7 + 0.35 * flick, rise(0.7) + 0.4 + 0.5 * flick, p.at[1] - side * (0.55 - 0.15 * flick)], FINE / 2, Material.Neon, TUBE.amber));
    });
    // the mirror ball: eight facets turning about the upright, and its core
    out.push(cube(BALL.at, FINE, Material.Metal, 0.9));
    for (let k = 0; k < 8; k++) {
        const turn = time * 0.45;
        const [sx, sy, sz] = [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1];
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        const r = BALL.radius * 0.55;
        out.push(
            cube(
                [BALL.at[0] + (sx * c - sz * s) * r, BALL.at[1] + sy * r, BALL.at[2] + (sx * s + sz * c) * r],
                FINE / 2,
                Material.Neon,
                // each facet its own hue, twinkling as it comes round
                [TUBE.cyan, TUBE.pink, TUBE.violet, TUBE.amber][(k + Math.floor(time * 2)) % 4],
                turn
            )
        );
    }
    return out;
};
