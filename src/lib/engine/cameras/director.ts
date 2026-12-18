import type { Vec3Tuple } from '#lib/engine/shared/math';
import { clamp01 } from '#lib/engine/shared/ease';

/** Where the camera is and what it looks at. */
export type Pose = { position: Vec3Tuple; target: Vec3Tuple };

/** Slow out, fast through the middle, slow in. */
export const easeInOutCubic = (t: number) => {
    const x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};

export type Orbit = {
    /** Radians around the vertical axis through the target. */
    yaw: number;
    /** Radians up (+) or down (-) from the base pose's elevation. */
    pitch: number;
    /** Distance multiplier (1 = base distance). */
    zoom: number;
};

export const NO_ORBIT: Orbit = { yaw: 0, pitch: 0, zoom: 1 };

/** Elevation limits (radians) so the viewer can neither flip over nor dive under the sea. */
export const MIN_ELEVATION = -0.25;
export const MAX_ELEVATION = 1.25;

/**
 * Swing a pose's camera around its own target: yaw around the vertical axis, pitch
 * toward or away from overhead (clamped), and dolly by `zoom`. The target stays put.
 */
export const orbitPose = ({ position, target }: Pose, { yaw, pitch, zoom }: Orbit): Pose => {
    const dx = position[0] - target[0];
    const dy = position[1] - target[1];
    const dz = position[2] - target[2];
    const flat = Math.hypot(dx, dz);
    const distance = Math.hypot(flat, dy) * zoom;
    const heading = Math.atan2(dz, dx) + yaw;
    // Clamp only what the viewer adds: a steep base pose stays exactly as authored.
    const base = Math.atan2(dy, flat);
    const elevation = pitch === 0 ? base : Math.min(Math.max(MAX_ELEVATION, base), Math.max(Math.min(MIN_ELEVATION, base), base + pitch));
    return {
        position: [
            target[0] + Math.cos(heading) * Math.cos(elevation) * distance,
            target[1] + Math.sin(elevation) * distance,
            target[2] + Math.sin(heading) * Math.cos(elevation) * distance
        ],
        target
    };
};

/** The most the viewer may look up or down from level, in radians. */
export const LOOK_LIMIT = 1.25;

/**
 * First person: the camera stays where it is and the viewer turns their head. Yaw turns the view
 * about the vertical, pitch tips it up or down (limited, so the head cannot turn over); the
 * distance to the target is kept.
 */
export const lookPose = ({ position, target }: Pose, { yaw, pitch }: Orbit): Pose => {
    const [dx, dy, dz] = [target[0] - position[0], target[1] - position[1], target[2] - position[2]];
    const flat = Math.hypot(dx, dz);
    const distance = Math.hypot(flat, dy) || 1;
    const heading = Math.atan2(dz, dx) + yaw;
    const elevation = Math.min(LOOK_LIMIT, Math.max(-LOOK_LIMIT, Math.atan2(dy, flat) + pitch));
    return {
        position,
        target: [
            position[0] + Math.cos(heading) * Math.cos(elevation) * distance,
            position[1] + Math.sin(elevation) * distance,
            position[2] + Math.sin(heading) * Math.cos(elevation) * distance
        ]
    };
};
