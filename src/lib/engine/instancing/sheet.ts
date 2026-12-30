/** The matrix a flat sheet of light is drawn by: out of it, up it and across it as columns, its middle last. */
import type { Vec3Tuple } from '#lib/engine/math/math';

/**
 * Write a sheet at `offset`: `out` is its thin way (out of its face, length `thick`), `up` its height,
 * `across` its width; each column's spare row is the shader's (`spare`: three values, one per column).
 */
export const writeSheet = (
    out: Float32Array,
    offset: number,
    sheet: { at: Vec3Tuple; facing: readonly [number, number]; wide: number; high: number; thick: number },
    spare: readonly [number, number, number]
) => {
    const { at, facing, wide, high, thick } = sheet;
    const [fx, fz] = facing;
    out.set([fx * thick, 0, fz * thick, spare[0]], offset);
    out.set([0, high, 0, spare[1]], offset + 4);
    out.set([-fz * wide, 0, fx * wide, spare[2]], offset + 8);
    out.set([at[0], at[1], at[2], 1], offset + 12);
};
