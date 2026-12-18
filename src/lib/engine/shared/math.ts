/**
 * Small allocation-free matrix helpers.
 *
 * Babylon Lite works on plain `Float32Array`s rather than `Matrix`/`Quaternion`
 * classes. Matrices are 4x4, 16 floats, stored in the same order Babylon.js uses
 * (and Lite's thin-instance buffers expect): basis vectors in [0..2], [4..6],
 * [8..10] and translation in [12..14].
 */

export type Vec3Tuple = [number, number, number];
export type QuatTuple = [number, number, number, number];

/**
 * Quaternion from Euler angles using Babylon's yaw (Y) → pitch (X) → roll (Z) order.
 * Equivalent to `Quaternion.RotationYawPitchRollToRef(y, x, z)` / `FromEulerAnglesToRef(x, y, z)`.
 */
export const quatFromEulerToRef = (x: number, y: number, z: number, out: QuatTuple): QuatTuple => {
    const halfRoll = z * 0.5;
    const halfPitch = x * 0.5;
    const halfYaw = y * 0.5;

    const sinRoll = Math.sin(halfRoll);
    const cosRoll = Math.cos(halfRoll);
    const sinPitch = Math.sin(halfPitch);
    const cosPitch = Math.cos(halfPitch);
    const sinYaw = Math.sin(halfYaw);
    const cosYaw = Math.cos(halfYaw);

    out[0] = cosYaw * sinPitch * cosRoll + sinYaw * cosPitch * sinRoll;
    out[1] = sinYaw * cosPitch * cosRoll - cosYaw * sinPitch * sinRoll;
    out[2] = cosYaw * cosPitch * sinRoll - sinYaw * sinPitch * cosRoll;
    out[3] = cosYaw * cosPitch * cosRoll + sinYaw * sinPitch * sinRoll;
    return out;
};

/**
 * Write a scale → rotation → translation matrix into `out` at `offset`.
 * Equivalent to Babylon's `Matrix.ComposeToRef(scale, rotation, translation, m)`.
 */
export const composeToArray = (scale: Readonly<Vec3Tuple>, rotation: Readonly<QuatTuple>, translation: Readonly<Vec3Tuple>, out: Float32Array, offset = 0): Float32Array => {
    const [sx, sy, sz] = scale;
    const [x, y, z, w] = rotation;

    const x2 = x + x;
    const y2 = y + y;
    const z2 = z + z;
    const xx = x * x2;
    const xy = x * y2;
    const xz = x * z2;
    const yy = y * y2;
    const yz = y * z2;
    const zz = z * z2;
    const wx = w * x2;
    const wy = w * y2;
    const wz = w * z2;

    out[offset + 0] = (1 - (yy + zz)) * sx;
    out[offset + 1] = (xy + wz) * sx;
    out[offset + 2] = (xz - wy) * sx;
    out[offset + 3] = 0;

    out[offset + 4] = (xy - wz) * sy;
    out[offset + 5] = (1 - (xx + zz)) * sy;
    out[offset + 6] = (yz + wx) * sy;
    out[offset + 7] = 0;

    out[offset + 8] = (xz + wy) * sz;
    out[offset + 9] = (yz - wx) * sz;
    out[offset + 10] = (1 - (xx + yy)) * sz;
    out[offset + 11] = 0;

    out[offset + 12] = translation[0];
    out[offset + 13] = translation[1];
    out[offset + 14] = translation[2];
    out[offset + 15] = 1;
    return out;
};

/** Write a pure translation matrix into `out` at `offset`. */
export const translationToArray = (x: number, y: number, z: number, out: Float32Array, offset = 0): Float32Array => {
    out.fill(0, offset, offset + 16);
    out[offset + 0] = 1;
    out[offset + 5] = 1;
    out[offset + 10] = 1;
    out[offset + 12] = x;
    out[offset + 13] = y;
    out[offset + 14] = z;
    out[offset + 15] = 1;
    return out;
};
