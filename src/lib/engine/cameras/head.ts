/**
 * The visitor's head. Everywhere in the world the camera is their eyes: one lens for each shape
 * of screen, a view that stays put whatever the page lays over it, turned and walked only because
 * something was typed (or the viewer drags to look about). Pure: poses in, poses out.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { LOOK_LIMIT, lookPose, type Pose } from './director';

/** The one lens, up and down in radians, for a wide screen and for an upright one. */
export const LENS = { wide: 1.1, tall: 1.45 } as const;
export const lensFor = (aspect: number) => (aspect < 1 ? LENS.tall : LENS.wide);

/**
 * The share of the view the foot of the page takes from a scene: the head is tipped down by it,
 * always the same, so that opening or folding the log moves nothing.
 */
const FRAMING = 0.24;
export const tipFor = (fov: number) => (FRAMING * fov) / 2;
/** What is seen from a pose: turned as the viewer has turned it, and tipped for the page. */
export const framed = (pose: Pose, fov: number, yaw = 0, pitch = 0): Pose => lookPose(pose, { yaw, pitch: pitch - tipFor(fov), zoom: 1 });

/** Which way a pose looks: round the vertical (0 = +X), up from level, and how far its target is. */
export const bearing = ({ position, target }: Pose) => {
    const [dx, dy, dz] = [target[0] - position[0], target[1] - position[1], target[2] - position[2]];
    const flat = Math.hypot(dx, dz);
    return {
        yaw: Math.atan2(dz, dx),
        pitch: Math.atan2(dy, flat),
        reach: Math.hypot(flat, dy) || 1
    };
};

/** A head at `position` looking along `yaw` and `pitch` at something `reach` away. */
export const looking = (position: Vec3Tuple, yaw: number, pitch: number, reach: number): Pose => {
    const up = Math.max(-LOOK_LIMIT, Math.min(LOOK_LIMIT, pitch));
    return {
        position,
        target: [position[0] + Math.cos(yaw) * Math.cos(up) * reach, position[1] + Math.sin(up) * reach, position[2] + Math.sin(yaw) * Math.cos(up) * reach]
    };
};

/** The short way round from one heading to another. */
export const turnBetween = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Turn the head of `pose` toward `point`, `amount` (0..1) of the way. The feet stay put. */
export const towards = (pose: Pose, point: Vec3Tuple, amount: number): Pose => {
    const t = Math.max(0, Math.min(1, amount));
    const from = bearing(pose);
    const to = bearing({ position: pose.position, target: point });
    return looking(pose.position, from.yaw + turnBetween(from.yaw, to.yaw) * t, from.pitch + (to.pitch - from.pitch) * t, from.reach);
};

export type Gait = {
    /** The fastest the feet go, in the scene's units a second. */
    speed: number;
    /** The fastest the head comes round, radians a second. */
    turn: number;
    /** Seconds for the last of a walk or a turn to settle (`SETTLE` unless said). */
    settle?: number;
};

/** Seconds for the last of a walk or a turn to settle. */
const SETTLE = 0.35;

/**
 * One step of the way from where the head is to where it is wanted: it comes round first, and
 * the feet wait while it is facing far from where it will; neither ever jumps.
 */
export const stride = (from: Pose, goal: Pose, dt: number, { speed, turn, settle = SETTLE }: Gait): Pose => {
    const [a, b] = [bearing(from), bearing(goal)];
    const ease = 1 - Math.exp(-dt / settle);
    const limit = (value: number, most: number) => Math.max(-most, Math.min(most, value));
    const swing = turnBetween(a.yaw, b.yaw);
    const yaw = a.yaw + limit(swing * ease * 1.6, turn * dt);
    const pitch = a.pitch + limit((b.pitch - a.pitch) * ease * 1.6, turn * dt);
    const away = [0, 1, 2].map((i) => goal.position[i] - from.position[i]);
    const distance = Math.hypot(...away);
    // facing well away from it, the feet hold back until the head has come round
    const willing = 0.25 + 0.75 * Math.max(0, Math.cos(Math.min(Math.PI / 2, Math.abs(swing))));
    const step = distance ? Math.min(distance * ease, speed * willing * dt) / distance : 0;
    const position = from.position.map((v, i) => v + away[i] * step) as Vec3Tuple;
    return looking(position, yaw, pitch, a.reach + (b.reach - a.reach) * ease);
};

/** Standing, the furthest the head is tipped up or down to what a landmark is for. */
const CRANE = { up: 0.24, down: -0.4 } as const;

/** Look from `eye` toward `to`, turned right round to it but tipped no further than a neck likes. */
export const level = (eye: Vec3Tuple, to: Vec3Tuple): Pose => {
    const { yaw, pitch, reach } = bearing({ position: eye, target: to });
    return looking(eye, yaw, Math.max(CRANE.down, Math.min(CRANE.up, pitch)), reach);
};

/**
 * Whether every one of `points` is on screen from `pose`: inside the view `fov` (up and down, in
 * radians) wide as the screen is (`aspect`, width over height), and in front of the eye.
 */
export const inFrame = ({ position, target }: Pose, fov: number, aspect: number, points: readonly Vec3Tuple[]) => {
    const [fx, fy, fz] = [target[0] - position[0], target[1] - position[1], target[2] - position[2]];
    const reach = Math.hypot(fx, fy, fz) || 1;
    const forward = [fx / reach, fy / reach, fz / reach];
    // right is forward turned a quarter round the vertical; up completes the three
    const flat = Math.hypot(forward[0], forward[2]) || 1;
    const right = [-forward[2] / flat, 0, forward[0] / flat];
    const up = [right[1] * forward[2] - right[2] * forward[1], right[2] * forward[0] - right[0] * forward[2], right[0] * forward[1] - right[1] * forward[0]];
    const tall = Math.tan(fov / 2);
    const wide = tall * aspect;
    const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return points.every((p) => {
        const d = [p[0] - position[0], p[1] - position[1], p[2] - position[2]];
        const depth = dot(d, forward);
        return depth > 0 && Math.abs(dot(d, right)) <= wide * depth && Math.abs(dot(d, up)) <= tall * depth;
    });
};

/** Half the width of the widest view, in radians: a point outside it, plus `margin`, is behind you. */
const VIEW_HALF = 1.1;

/**
 * Whether `point` is in view of a head at `eyes` looking at `target`, with `margin` radians of
 * slack all round: so anything made or moved only where this is false is never seen to appear.
 */
export const inView = (eyes: Vec3Tuple, target: Vec3Tuple, point: Vec3Tuple, margin = 0.25): boolean => {
    const d = (a: Vec3Tuple, b: Vec3Tuple) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [f, p] = [d(eyes, target), d(eyes, point)];
    const [fl, pl] = [Math.hypot(f[0], f[1], f[2]), Math.hypot(p[0], p[1], p[2])];
    if (!fl || !pl) return true;
    const cos = (f[0] * p[0] + f[1] * p[1] + f[2] * p[2]) / (fl * pl);
    return Math.acos(Math.max(-1, Math.min(1, cos))) < VIEW_HALF + margin;
};

/**
 * The up of a view from `position` to `target` rolled by `roll` radians: + tips it to the right
 * (left-handed: with +z ahead, +x is to the right).
 */
export const rolledUp = (position: readonly number[], target: readonly number[], roll: number): [number, number, number] => {
    if (!roll) return [0, 1, 0];
    const [dx, dz] = [target[0] - position[0], target[2] - position[2]];
    const flat = Math.hypot(dx, dz) || 1;
    const [rx, rz] = [dz / flat, -dx / flat];
    return [rx * Math.sin(roll), Math.cos(roll), rz * Math.sin(roll)];
};
