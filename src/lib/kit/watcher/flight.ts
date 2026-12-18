import type { Patrol } from '#lib/engine/scene/realm';
import { screenToWorld, type View } from '#lib/engine/scene/framing';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { add3, lerp3 } from '#lib/engine/voxels/shapes';
import { smooth } from '#lib/engine/shared/ease';

export type DroneState = {
    position: Vec3Tuple;
    /** Where its searchlight is pointed. */
    target: Vec3Tuple;
};

/** How far from the viewer they hold when they have found someone. */
const STANDOFF = 11;

/**
 * Drone `i` of `count`, `clock` seconds into its rounds. It circles the patrol sweeping its
 * light across the ground; as `hunt` rises it closes in on `quarry` (where the viewer is)
 * and turns its light on them.
 */
export const droneState = (i: number, count: number, clock: number, patrol: Patrol, hunt: number, quarry: Vec3Tuple): DroneState => {
    const { centre, radius, height, floor } = patrol;
    const turn = i % 2 === 0 ? 1 : -1;
    const angle = (i / count) * Math.PI * 2 + clock * (0.1 + i * 0.017) * turn;
    const range = radius * (0.7 + 0.3 * Math.sin(clock * 0.19 + i * 2.1));
    const round: Vec3Tuple = [centre[0] + Math.cos(angle) * range, centre[1] + height + Math.sin(clock * 0.6 + i * 1.3) * 1.6, centre[2] + Math.sin(angle) * range];
    // the light wanders under and ahead of it
    const sweep: Vec3Tuple = [
        centre[0] + (round[0] - centre[0]) * 0.72 + Math.sin(clock * 0.8 + i * 1.7) * radius * 0.2,
        floor,
        centre[2] + (round[2] - centre[2]) * 0.72 + Math.cos(clock * 0.61 + i * 2.3) * radius * 0.2
    ];

    // closing in, they ring the quarry from above and keep shifting
    const ring = (i / count) * Math.PI * 2 + clock * 0.7;
    const post = add3(quarry, [Math.cos(ring) * STANDOFF, 4 + Math.sin(clock * 2 + i) * 1.2, Math.sin(ring) * STANDOFF]);
    const near = Math.max(0, hunt - 0.35) / 0.65;
    return {
        position: lerp3(round, post, near * near),
        target: lerp3(sweep, quarry, Math.min(1, hunt * hunt * 1.1))
    };
};

/** How low the world lets a flier go at `x, z`: the top of whatever stands within `radius`. */
export type Air = (x: number, z: number, radius: number) => number;

/** A drone's size round its middle (its ring), and how far over anything it keeps. */
export const HULL = { radius: 2.2, over: 2 } as const;

/**
 * `at`, kept over whatever stands under a drone there (its ring clear of every roof, spire and
 * wire): lifted, never moved aside, so it rises over a building rather than going into it.
 * `over`: how far over the top it keeps (less for one that has fallen and lies there).
 */
export const overTops = (at: Vec3Tuple, air: Air | undefined, over: number = HULL.over): Vec3Tuple => {
    if (!air) return at;
    const low = air(at[0], at[2], HULL.radius) + over;
    return at[1] >= low ? at : [at[0], low, at[2]];
};

/** Where on screen a diving drone comes from, and where it ends up: in your face. */
const DIVE = { from: [0.5, 0.95], to: [0.12, 0.3], far: 34, near: 8 } as const;

/** A drone diving at the viewer, `progress` (0..1) of the way to hitting. */
export const divePosition = (view: View, progress: number): Vec3Tuple => {
    const eased = smooth(progress);
    const mix = (a: number, b: number) => a + (b - a) * eased;
    return screenToWorld(view, [mix(DIVE.from[0], DIVE.to[0]), mix(DIVE.from[1], DIVE.to[1])], mix(DIVE.far, DIVE.near));
};
