/**
 * What you land on, and what you leap for, in the fall (`plunge.ts`): three platforms, each a
 * stepped ramp of plates falling more slowly than you so you catch it (a slab of the street, a
 * girder, a block of the building behind the shutter), and the green portals you leap at, a ring
 * of cubes each that opens as you gather yourself and sinks away. Each is a mover that plays
 * once, on the clock of the beat: its way is a hair long (a mover's pace is its way on the ground)
 * and carries the fall in height. Pure: the movers, and when each is there.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Mover, Part } from '#lib/engine/voxels/figures/movers';
import { Material, type MaterialId } from '#lib/engine/voxels/town';
import { streetPoint } from '#lib/visit/street/layout';
import { FRIENDLY, friendlyAt, LEG_SECONDS, PART, PLATFORM, platformAt, platformOf } from './plunge';
import { LEG_DIRS } from './plunge';

/** One mover, and the seconds of the beat it is there from and to. */
export type Stage = {
    mover: Mover;
    from: number;
    to: number;
    kind: 'platform' | 'portal';
    /** Which part of the fall (0 to 2). */
    part: number;
};

/** A hair along its heading, so that a mover that does not travel still has a heading. */
const HAIR = 0.2;

/** The world point of a grid point `[u, y, s]`. */
const world = ([u, y, s]: Vec3Tuple): Vec3Tuple => streetPoint(s, u, y);

/** A way that falls from `a` for `seconds` at `down` a second, heading along `dir` (the grid's `[across, along]`). */
const falling = (a: Vec3Tuple, dir: readonly [number, number], down: number, seconds: number): readonly Vec3Tuple[] => {
    const start = world(a);
    const there = world([a[0] + dir[0] * HAIR, a[1] - down * seconds, a[2] + dir[1] * HAIR]);
    return [start, [there[0], there[1], there[2]]];
};

/** Plates stepping up a ramp `PLATFORM.length` long, `PLATFORM.width` across, in the materials of what it is. */
const ramp = (top: MaterialId, edge: MaterialId, stripe?: MaterialId): Part[] => {
    const parts: Part[] = [];
    const step = 1;
    const thick = 2;
    for (let k = 0; k < PLATFORM.length / step; k++) {
        const rise = PLATFORM.slope * (k + 0.5) * step;
        parts.push({
            at: [(k + 0.5) * step, rise - thick / 2, 0],
            size: [step, thick, PLATFORM.width],
            material: top
        });
        for (const side of [-1, 1])
            parts.push({
                at: [(k + 0.5) * step, rise + 0.3, side * (PLATFORM.width / 2 - 0.4)],
                size: [step, 0.6, 0.8],
                material: edge
            });
        if (stripe && k % 2 === 0)
            parts.push({
                at: [(k + 0.5) * step, rise + 0.05, 0],
                size: [step * 0.9, 0.12, 0.7],
                material: stripe
            });
    }
    return parts;
};

/** What each platform is made of: the street's slab, a girder, a block with lit windows. */
const PLATFORMS: readonly Part[][] = [ramp(Material.Concrete, Material.Trim, Material.Paint), ramp(Material.Metal, Material.Neon), ramp(Material.Concrete, Material.Warm)];

/** A ring of green cubes, two deep, standing in the plane across the way you leap: big enough to read from far off. */
const RING: readonly Part[] = [
    [7, 1.6, 28],
    [5.2, 1.2, 20]
].flatMap(([radius, size, count]) =>
    Array.from({ length: count }, (_, i) => {
        const turn = (i / count) * Math.PI * 2;
        return {
            at: [0, Math.sin(turn) * radius, Math.cos(turn) * radius] as Vec3Tuple,
            size: [size, size, size] as Vec3Tuple,
            material: Material.Portal
        };
    })
);

/** Every platform and portal of the fall. */
export const stages = (): Stage[] =>
    [0, 1, 2].flatMap((i) => {
        const { start } = platformOf(i);
        const dir = LEG_DIRS[i];
        // the platform: there from the start of its part to the end of it, falling at its own pace
        const [ta, tb] = [start, start + LEG_SECONDS];
        const speed = HAIR / (tb - ta);
        const platform: Stage = {
            kind: 'platform',
            part: i,
            from: ta,
            to: tb,
            mover: {
                way: falling(platformAt(i, ta), dir, PLATFORM.speed, tb - ta),
                speed,
                from: -speed * ta,
                seed: 0.2 + i * 0.3,
                parts: PLATFORMS[i]
            }
        };
        // the portal: there as you gather yourself, sinking away as you go
        const t0 = start + PART.air + PART.run + PART.hold;
        const [pa, pb] = [t0 - FRIENDLY.before, t0 + PART.jump + FRIENDLY.after];
        const first = friendlyAt(i, pa + 0.001)!;
        const pspeed = HAIR / (pb - pa);
        const portal: Stage = {
            kind: 'portal',
            part: i,
            from: pa,
            to: pb,
            mover: {
                way: falling(first.at, dir, FRIENDLY.sink, pb - pa),
                speed: pspeed,
                from: -pspeed * pa,
                seed: 0.55,
                parts: RING
            }
        };
        return [platform, portal];
    });
