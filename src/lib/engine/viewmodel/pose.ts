/**
 * Where the arms are, in the view's own space (`x` right, `y` up, `z` ahead of the eyes): at rest
 * low in the corners, hands leading ahead, palms in, as in a shooter with nothing in its hands;
 * swinging with the feet, breathing, drifting, trailing a turn of the head; the left brought up
 * to be read; and whatever they are doing (`acts.ts`) on top. Pure: what the body is doing in,
 * two placements out for each arm (the forearm, and the hand bent at the wrist).
 */
import type { Vec3Tuple } from '#lib/engine/shared/math';
import type { ArmMove } from './acts';
import { SCREEN, type Side } from './model';

/** The side of an arm's voxel, in the view's units. */
export const ARM_VOXEL = 0.0125;

/**
 * The arms' own lens, up and down in radians, narrower than the world's: a wide lens stretches
 * what is this near, as in a shooter, where the arms are drawn with a lens of their own.
 */
export const ARMS_LENS = { wide: 0.9, tall: 1.2 } as const;
export const armsLens = (aspect: number) => (aspect < 1 ? ARMS_LENS.tall : ARMS_LENS.wide);

/** A part's placement: where its wrist is, and its own axes (each a unit vector). */
export type ArmPose = { origin: Vec3Tuple; x: Vec3Tuple; y: Vec3Tuple; z: Vec3Tuple };

/** Both parts of one arm, from the same wrist. */
export type ArmParts = { forearm: ArmPose; hand: ArmPose };

export type Body = {
    /** The arms' lens, up and down in radians, and the view's width over its height. */
    fov: number;
    aspect: number;
    /** Where in a stride the feet are: a step is π. */
    phase: number;
    /** 0 standing, 1 a walk, up to `RUNNING`. */
    pace: number;
    /** Seconds, for the breath and the drift. */
    time: number;
    /** How far the arms still trail a turn of the head: across and up, radians. */
    sway: readonly [number, number];
    /** 0 at rest .. 1 the deck held up to be read (a spring: a little past, at times). */
    raised: number;
    /** What the arms are doing, and where an aimed act points (a direction from the eyes). */
    act?: { left: ArmMove; right: ArmMove; aim: Vec3Tuple };
    /** Off the ground: -1 falling hard .. 1 rising fast (0 on the ground). */
    air?: number;
};

export const RUNNING = 1.6;

const add = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (v: Vec3Tuple, f: number): Vec3Tuple => [v[0] * f, v[1] * f, v[2] * f];
const unit = (v: Vec3Tuple) => scale(v, 1 / (Math.hypot(...v) || 1));
const cross = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a: Vec3Tuple, b: Vec3Tuple, t: number) => add(scale(a, 1 - t), scale(b, t));

/** Square axes from which way the fingers point and which way the back of the hand faces. */
const aimed = (origin: Vec3Tuple, ahead: Vec3Tuple, back: Vec3Tuple): ArmPose => {
    const z = unit(ahead);
    const along = back[0] * z[0] + back[1] * z[1] + back[2] * z[2];
    const y = unit(add(back, scale(z, -along)));
    return { origin, x: cross(y, z), y, z };
};

/** Where a point of an arm (in its voxels) is in the view. */
export const onArm = ({ origin, x, y, z }: ArmPose, p: Vec3Tuple): Vec3Tuple =>
    add(origin, add(scale(x, p[0] * ARM_VOXEL), add(scale(y, p[1] * ARM_VOXEL), scale(z, p[2] * ARM_VOXEL))));

/**
 * The hand bent at the wrist: `flex` toward the palm, `aside` toward the little finger (its side
 * is `way`: the left hand is the right mirrored).
 */
const bent = (forearm: ArmPose, flex: number, aside: number, way: number): ArmParts => {
    const { origin, x, y, z } = forearm;
    const down = add(scale(z, Math.cos(flex)), scale(y, -Math.sin(flex)));
    const back = add(scale(y, Math.cos(flex)), scale(z, Math.sin(flex)));
    const ahead = add(scale(down, Math.cos(aside)), scale(x, way * Math.sin(aside)));
    return { forearm, hand: aimed(origin, ahead, back) };
};

/**
 * The deck held up to be read: how much of the view its screen may fill, where its middle sits
 * (-1..1 across and up), and how far it is tipped.
 */
export type Held = { high: number; wide: number; x: number; y: number; tilt: number };
export const HELD: Held = { high: 0.44, wide: 0.84, x: 0, y: 0.14, tilt: 0 };

const resting = (side: Side, body: Body): ArmParts => {
    const way = side === 'left' ? -1 : 1;
    const tall = body.aspect < 1;
    const deep = tall ? 1.02 : 0.95;
    const half = Math.tan(body.fov / 2) * deep;
    const wide = half * body.aspect;
    const swing = Math.sin(body.phase) * body.pace;
    // each step: the weight comes down and across, and the arms pump against each other
    const drop = Math.abs(Math.cos(body.phase)) * body.pace;
    const breath = Math.sin(body.time * 1.5) * 0.004;
    // never quite still: each arm drifts on two slow beats of its own
    const t = body.time + (side === 'left' ? 2.1 : 0);
    const drift: Vec3Tuple = [Math.sin(t * 0.61) * 0.005 + Math.sin(t * 1.37) * 0.002, Math.sin(t * 0.83 + 1) * 0.004 + Math.sin(t * 1.9) * 0.0015, 0];
    const [swayX, swayY] = body.sway;
    const origin: Vec3Tuple = add(drift, [
        way * wide * (tall ? (side === 'left' ? 0.5 : 0.6) : side === 'left' ? 0.42 : 0.5) + Math.sin(body.phase) * 0.02 * body.pace - swayX * 0.12,
        -half * (side === 'left' ? 0.56 : 0.62) - drop * 0.028 + breath - swayY * 0.1,
        deep + way * swing * 0.055
    ]);
    // the forearms come up from below the frame and point on ahead, barely in
    const forearm = aimed(
        origin,
        [-way * (tall ? 0.05 : 0.12) - swayX * 0.4, 0.3 + way * swing * 0.09 - swayY * 0.3, 1],
        // the right shows the back of its hand, palm in; the left is rolled so its deck is seen
        side === 'left' ? [-0.35, 1, -0.5] : [1, 0.5, -0.1]
    );
    // the hand hangs a little from the wrist, falls behind the step, and breathes
    const flex = 0.18 + Math.cos(body.phase) * 0.1 * body.pace + Math.sin(t * 0.9) * 0.04 + swayY * 0.3;
    return bent(forearm, flex, 0.08 + Math.sin(t * 0.7) * 0.03 - swayX * 0.2 * way, way);
};

/** The left arm across the view, its screen square to the eyes where `held` says. */
const facing = (body: Body, held: Held): ArmParts => {
    const t = Math.tan(body.fov / 2);
    const long = (SCREEN.z[1] - SCREEN.z[0]) * ARM_VOXEL;
    const high = (SCREEN.x[1] - SCREEN.x[0]) * ARM_VOXEL;
    // far enough off for the screen to fit, whichever way the view is narrow
    const deep = Math.max(high / (2 * t * held.high), long / (2 * t * body.aspect * held.wide));
    const middle: Vec3Tuple = [held.x * t * body.aspect * deep + Math.sin(body.phase) * 0.004 * body.pace, held.y * t * deep + Math.sin(body.time * 1.5) * 0.0006, deep];
    // fingers to the right (tipped up by `tilt`), the back of the hand to the eyes
    const flat = aimed([0, 0, 0], [Math.cos(held.tilt), Math.sin(held.tilt), 0], [0, 0, -1]);
    const centre = onArm(flat, [0, SCREEN.y, (SCREEN.z[0] + SCREEN.z[1]) / 2]);
    return bent({ ...flat, origin: add(middle, scale(centre, -1)) }, 0.3, 0.05, -1);
};

/** The left arm held up to be read; the right one out of the way. */
const reading = (side: Side, body: Body): ArmParts => {
    if (side === 'left') return facing(body, HELD);
    const rest = resting(side, { ...body, pace: body.pace * 0.4 });
    const lower = (p: ArmPose) => ({ ...p, origin: add(p.origin, [0.08, -0.14, 0]) });
    return { forearm: lower(rest.forearm), hand: lower(rest.hand) };
};

/** Smooth from 0 to 1, and straight on past either end (a spring's overshoot). */
const ease = (t: number) => (t <= 0 || t >= 1 ? t : t * t * (3 - 2 * t));

const blend = (from: ArmParts, to: ArmParts, t: number): ArmParts => {
    const part = (a: ArmPose, b: ArmPose) => aimed(mix(a.origin, b.origin, t), mix(a.z, b.z, t), mix(a.y, b.y, t));
    return { forearm: part(from.forearm, to.forearm), hand: part(from.hand, to.hand) };
};

const dot = (a: Vec3Tuple, b: Vec3Tuple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * An arm moved by what it is doing: the forearm shifted and turned (aimed, if it aims) about the
 * wrist, the hand carried with it and bent further.
 */
const acted = ({ forearm, hand }: ArmParts, move: ArmMove, aim: Vec3Tuple): ArmParts => {
    const origin = add(forearm.origin, move.shift);
    let ahead = unit(add(forearm.z, [move.turn[0], move.turn[1], 0]));
    if (move.aim > 0) ahead = unit(mix(ahead, unit(add(scale(unit(aim), 4), scale(origin, -1))), move.aim));
    const back = mix(forearm.y, [0, 0.2, -1], move.face);
    const moved = aimed(origin, ahead, back);
    // the hand keeps its bend from the forearm, then bends on
    const carry = (v: Vec3Tuple): Vec3Tuple => {
        const [a, b, c] = [dot(v, forearm.x), dot(v, forearm.y), dot(v, forearm.z)];
        return add(scale(moved.x, a), add(scale(moved.y, b), scale(moved.z, c)));
    };
    const [z, y] = [carry(hand.z), carry(hand.y)];
    const f = move.flex;
    const bentZ = add(scale(z, Math.cos(f)), scale(y, -Math.sin(f)));
    const bentY = add(scale(y, Math.cos(f)), scale(z, Math.sin(f)));
    return { forearm: moved, hand: aimed(origin, bentZ, bentY) };
};

/** Off the ground: rising, the arms come up a little; falling, they are flung out wide. */
export const aloft = (side: Side, air: number): ArmMove => {
    const way = side === 'left' ? -1 : 1;
    const [fall, rise] = [Math.max(0, -air), Math.max(0, air)];
    return {
        shift: [way * 0.16 * fall, 0.12 * fall + 0.05 * rise, -0.04 * fall],
        turn: [way * 0.7 * fall, 0.25 * fall + 0.2 * rise],
        aim: 0,
        face: 0,
        flex: -0.25 * fall
    };
};

export const armPose = (side: Side, body: Body): ArmParts => {
    let pose = resting(side, body);
    const raised = ease(Math.max(-0.15, Math.min(1.15, body.raised)));
    if (raised !== 0) {
        const to = reading(side, body);
        pose = raised === 1 ? to : blend(pose, to, raised);
    }
    if (body.air) pose = acted(pose, aloft(side, body.air), [0, 0, 1]);
    return body.act ? acted(pose, body.act[side], body.act.aim) : pose;
};

/** Where a point of an arm (in its voxels) is on the page, in pixels. */
export const onPage = (pose: ArmPose, p: Vec3Tuple, { fov, width, height }: { fov: number; width: number; height: number }): [number, number] => {
    const t = Math.tan(fov / 2);
    const [px, py, pz] = onArm(pose, p);
    const deep = Math.max(pz, 1e-3);
    return [(0.5 + px / (2 * t * (width / height) * deep)) * width, (0.5 - py / (2 * t * deep)) * height];
};

/** Where the corners of the deck's screen are on the view, in pixels: top left, then clockwise. */
export const screenCorners = (left: ArmPose, view: { fov: number; width: number; height: number }): [number, number][] => {
    const [x0, x1] = SCREEN.x;
    const [z0, z1] = SCREEN.z;
    // held up, `-x` of the arm is the top of the screen and `z` runs to the right
    return (
        [
            [x0, z0],
            [x0, z1],
            [x1, z1],
            [x1, z0]
        ] as const
    ).map(([x, z]) => onPage(left, [x, SCREEN.y + 0.2, z], view));
};

/**
 * Which way to point for a spot on the page (shares of its width and height), in the arms' view
 * space: a direction from the eyes.
 */
export const pointing = ([u, v]: readonly [number, number], fov: number, aspect: number): Vec3Tuple => {
    const t = Math.tan(fov / 2);
    return unit([(u - 0.5) * 2 * t * aspect, (0.5 - v) * 2 * t, 1]);
};

/**
 * The CSS `matrix3d` that lays a `wide` by `high` element onto the four corners given, top left
 * then clockwise (the element's `transform-origin` at `0 0`).
 */
export const ontoCorners = (corners: readonly (readonly [number, number])[], wide: number, high: number) => {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = corners;
    const [dx1, dx2, dx3] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3];
    const [dy1, dy2, dy3] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3];
    const det = dx1 * dy2 - dx2 * dy1;
    if (!det) return undefined;
    const g = (dx3 * dy2 - dx2 * dy3) / det;
    const h = (dx1 * dy3 - dx3 * dy1) / det;
    const values = [(x1 - x0 + g * x1) / wide, (y1 - y0 + g * y1) / wide, 0, g / wide, (x3 - x0 + h * x3) / high, (y3 - y0 + h * y3) / high, 0, h / high, 0, 0, 1, 0, x0, y0, 0, 1];
    return `matrix3d(${values.map((v) => +v.toFixed(8)).join(',')})`;
};
