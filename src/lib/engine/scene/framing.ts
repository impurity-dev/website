import type { Pose } from '#lib/engine/cameras/director';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { add3, lerp3, norm3, scale3, sub3 } from '#lib/engine/voxels/shapes';
import { rolledUp } from '#lib/engine/cameras/head';

/** A place on screen: -1..1 from left to right and bottom to top. */
export type ScreenPoint = [number, number];

const cross3 = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** What the camera sees: its pose, its (vertical) field of view, its shape, and how far it is rolled (radians, + tips it right). */
export type View = { pose: Pose; fov: number; aspect: number; roll?: number };

/** The camera's own right and up, as the camera builds them: rolled with it. */
const axesOf = ({ pose, roll = 0 }: View) => {
    const forward = norm3(sub3(pose.target, pose.position));
    const right = norm3(cross3(rolledUp(pose.position, pose.target, roll), forward));
    return { forward, right, up: cross3(forward, right) };
};

/** The world point `distance` in front of the camera that appears at `at` on screen. */
export const screenToWorld = (view: View, at: ScreenPoint, distance: number) => {
    const { pose, fov, aspect } = view;
    const { forward, right, up } = axesOf(view);
    const half = Math.tan(fov / 2) * distance;
    const centre = add3(pose.position, scale3(forward, distance));
    return add3(centre, add3(scale3(right, at[0] * half * aspect), scale3(up, at[1] * half)));
};

/** Where a world point appears on screen, and how far in front it is (negative: behind). */
export const worldToScreen = (view: View, point: Vec3Tuple) => {
    const { pose, fov, aspect } = view;
    const { forward, right, up } = axesOf(view);
    const to = sub3(point, pose.position);
    const dot = (v: Vec3Tuple) => v[0] * to[0] + v[1] * to[1] + v[2] * to[2];
    const depth = dot(forward);
    const half = Math.tan(fov / 2) * Math.max(depth, 1e-6);
    return { at: [dot(right) / (half * aspect), dot(up) / half] as ScreenPoint, depth };
};

export type EyePlacement = {
    centre: Vec3Tuple;
    /** Radius in world units. */
    size: number;
    right: Vec3Tuple;
    up: Vec3Tuple;
    /** Faces the camera. */
    normal: Vec3Tuple;
};

/** Where it hangs when idle: it picks a different corner of the sky each time. */
export const PERCHES: readonly ScreenPoint[] = [
    [-0.62, 0.42],
    // the HUD owns the top right corner, so this perch sits lower
    [0.6, 0.26],
    [0.05, 0.58]
];
/** Where it opens when it intercepts you: dead ahead, clear of the terminal. */
export const IN_YOUR_PATH: ScreenPoint = [0, 0.24];

/** Radius as a fraction of half the screen height. */
export const EYE_SCALE = { idle: 0.17, intercept: 0.36 } as const;

/** Hold the eye in front of the realm's geometry, wherever the camera is. */
export const placeEye = (view: View, at: ScreenPoint, scale: number): EyePlacement => {
    const { pose, fov } = view;
    const reach = Math.hypot(...sub3(pose.target, pose.position));
    const distance = Math.min(30, Math.max(9, reach * 0.4));
    const centre = screenToWorld(view, at, distance);
    const normal = norm3(sub3(pose.position, centre));
    const right = norm3(cross3(normal, [0, 1, 0]));
    const up = cross3(right, normal);
    return { centre, size: Math.tan(fov / 2) * distance * scale, right, up, normal };
};

const noise = (n: number) => {
    const x = Math.sin(n * 127.1) * 43758.5453;
    return x - Math.floor(x);
};

/** Seconds the eye holds a look before snapping to the next. */
const SACCADE = 0.75;

/** Where on screen it is looking while it searches: holds, then snaps elsewhere. */
export const searchPoint = (time: number): ScreenPoint => {
    const clock = time / SACCADE;
    const step = Math.floor(clock);
    const at = (n: number): Vec3Tuple => [noise(n) * 1.7 - 0.85, noise(n + 0.5) * 0.9 - 0.6, 0];
    const t = Math.min(1, (clock - step) / 0.16);
    const [x, y] = lerp3(at(step - 1), at(step), t * t * (3 - 2 * t));
    return [x, y];
};

/** Iris offset (eye radii) so it looks from `eye` toward `look`; centred when staring. */
export const irisOffset = (eye: ScreenPoint, look: ScreenPoint, stare: number): ScreenPoint => {
    const dx = (look[0] - eye[0]) * 0.28;
    const dy = (look[1] - eye[1]) * 0.28;
    const length = Math.hypot(dx, dy);
    const reach = (Math.min(0.3, length) / (length || 1)) * (1 - stare);
    return [dx * reach, dy * reach];
};
