/** The arcade's cube kit, shared by the builders: sizes, a seeded `put`, and `box`. */
import { Blocks, type MaterialId } from '#lib/engine/voxels/town';
import { ROOM } from '#lib/visit/arcade/room/room';

export const FINE = 0.75;
export const COARSE = 1.5;

export type Put = (x: number, y: number, z: number, material: MaterialId, size?: number) => void;

export const putter =
    (blocks: Blocks, seed: number, top: number = ROOM.ceiling): Put =>
    (x, y, z, material, size = FINE) =>
        blocks.add(x, y, z, size, material, seed, y / top);

/** Fill a box of cubes (or, `hollow`, only its outside). */
export const box = (put: Put, [x0, x1]: [number, number], [y0, y1]: [number, number], [z0, z1]: [number, number], material: MaterialId, size = FINE, hollow = false) => {
    const steps = (a: number, b: number) => {
        const out: number[] = [];
        const [lo, hi] = a < b ? [a, b] : [b, a];
        for (let v = lo + size / 2; v < hi + 1e-6; v += size) out.push(v);
        return out;
    };
    const xs = steps(x0, x1);
    const ys = steps(y0, y1);
    const zs = steps(z0, z1);
    xs.forEach((x, i) =>
        ys.forEach((y, j) =>
            zs.forEach((z, k) => {
                const edge = i === 0 || i === xs.length - 1 || j === 0 || j === ys.length - 1 || k === 0 || k === zs.length - 1;
                if (!hollow || edge) put(x, y, z, material, size);
            })
        )
    );
};
