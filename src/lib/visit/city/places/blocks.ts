/** Small shapes the places are built from. */
import type { Rgb } from '#lib/content/locations';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { lerp3, len3, Motion, sub3 } from '#lib/engine/voxels/shapes';
import type { Voxel } from '#lib/engine/voxels/block';

/** A solid box of blocks, `size` across, standing on `base` (the middle of its floor). */
export const box = ([x, y, z]: Vec3Tuple, [nx, ny, nz]: [number, number, number], size: number, extra: Partial<Voxel> & { c: Rgb }): Voxel[] => {
    const voxels: Voxel[] = [];
    for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
            for (let k = 0; k < nz; k++) {
                // only the outside is ever seen
                if (i > 0 && i < nx - 1 && j > 0 && j < ny - 1 && k > 0 && k < nz - 1) continue;
                voxels.push({
                    p: [x + (i - (nx - 1) / 2) * size, y + (j + 0.5) * size, z + (k - (nz - 1) / 2) * size],
                    s: size * 0.96,
                    ...extra
                });
            }
        }
    }
    return voxels;
};

/** A line of blocks from `a` to `b`. */
export const strut = (a: Vec3Tuple, b: Vec3Tuple, size: number, extra: Partial<Voxel> & { c: Rgb }, pulse = false): Voxel[] => {
    const steps = Math.max(1, Math.ceil(len3(sub3(b, a)) / (size * 1.1)));
    return Array.from({ length: steps + 1 }, (_, i): Voxel => ({
        p: lerp3(a, b, i / steps),
        s: size,
        ...extra,
        ...(pulse ? { m: Motion.Pulse, p1: 0.2, p2: i * 0.55 } : {})
    }));
};

/** A ring of blocks about `centre`, lying flat (`xz`) or standing across the view (`zy`). */
export const ring = ([x, y, z]: Vec3Tuple, radius: number, plane: 'xz' | 'zy' | 'xy', size: number, extra: Partial<Voxel> & { c: Rgb }): Voxel[] => {
    const count = Math.max(8, Math.ceil((radius * Math.PI * 2) / (size * 1.15)));
    return Array.from({ length: count }, (_, i): Voxel => {
        const angle = (i / count) * Math.PI * 2;
        const [u, v] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
        const p: Vec3Tuple = plane === 'xz' ? [x + u, y, z + v] : plane === 'zy' ? [x, y + v, z + u] : [x + u, y + v, z];
        return { p, s: size, ...extra };
    });
};

/** A small solid ball of blocks. */
export const ball = ([x, y, z]: Vec3Tuple, radius: number, size: number, extra: Partial<Voxel> & { c: Rgb }): Voxel[] => {
    const voxels: Voxel[] = [];
    const n = Math.ceil(radius / size);
    for (let i = -n; i <= n; i++) {
        for (let j = -n; j <= n; j++) {
            for (let k = -n; k <= n; k++) {
                const r = Math.hypot(i, j, k) * size;
                if (r > radius || r < radius - size * 1.2) continue;
                voxels.push({
                    p: [x + i * size, y + j * size, z + k * size],
                    s: size * 0.92,
                    ...extra
                });
            }
        }
    }
    return voxels;
};
