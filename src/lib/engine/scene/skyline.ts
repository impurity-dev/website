/**
 * The top of whatever stands on each patch of ground, from the cubes a world is drawn with: how
 * low something flying over it may go. Coarse (a patch a few units across), and as high as the
 * highest cube on it, so a flier kept over it never goes into anything. Pure.
 */
import type { Vec3Tuple } from '#lib/engine/shared/math';

/** Cubes as they are packed for drawing: a matrix each, its last column where the cube is. */
export type PackedCubes = { matrices: Float32Array; count: number };

const OFFSET = 32768;

export type SkylineProps = {
    /** How wide a patch of ground is. */
    patch?: number;
};

export class Skyline {
    private readonly tops = new Map<number, number>();

    private readonly patch: number;

    constructor(props: SkylineProps = {}) {
        this.patch = props.patch ?? 4;
    }

    private key = (i: number, j: number) => (i + OFFSET) * 65536 + (j + OFFSET);

    /** Something standing at `x, z`, `half` either side, its top at `top`. */
    raise = (x: number, z: number, top: number, half = 0) => {
        const p = this.patch;
        for (let i = Math.floor((x - half) / p); i <= Math.floor((x + half) / p); i++)
            for (let j = Math.floor((z - half) / p); j <= Math.floor((z + half) / p); j++) {
                const k = this.key(i, j);
                if (top > (this.tops.get(k) ?? -Infinity)) this.tops.set(k, top);
            }
    };

    /** Cubes packed for drawing (their size is the length of the matrix's first column). */
    addPacked = ({ matrices, count }: PackedCubes) => {
        for (let i = 0; i < count; i++) {
            const m = i * 16;
            const half = Math.hypot(matrices[m], matrices[m + 1], matrices[m + 2]) / 2;
            this.raise(matrices[m + 12], matrices[m + 14], matrices[m + 13] + half, half);
        }
    };

    /** Cubes of a side `size` at these middles. */
    addCubes = (middles: readonly Vec3Tuple[], size: number) => {
        for (const [x, y, z] of middles) this.raise(x, z, y + size / 2, size / 2);
    };

    /** The top of the highest thing within `radius` of `x, z` (none: -Infinity). */
    topAt = (x: number, z: number, radius = 0): number => {
        const p = this.patch;
        let top = -Infinity;
        for (let i = Math.floor((x - radius) / p); i <= Math.floor((x + radius) / p); i++)
            for (let j = Math.floor((z - radius) / p); j <= Math.floor((z + radius) / p); j++) top = Math.max(top, this.tops.get(this.key(i, j)) ?? -Infinity);
        return top;
    };
}
