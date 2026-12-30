import type { Vec3Tuple } from '#lib/engine/math/math';

/** Where a thing is, as plain numbers: no street, no room, no chapter. */
export type Transform = {
    readonly position: Readonly<Vec3Tuple>;
    /** Turns about x, y, z, in radians. */
    readonly rotation: Readonly<Vec3Tuple>;
    readonly scale: Readonly<Vec3Tuple>;
};

export const IDENTITY: Transform = { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] };

/** The transform that only stands at `position`. */
export const at = (position: Readonly<Vec3Tuple>): Transform => ({ ...IDENTITY, position });
