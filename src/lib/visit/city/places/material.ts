/**
 * The three things a place is made of (owner, 2026-12-10): **real** (the clean facade kit),
 * **grown** (organic, tapering, a dull rust glow) and **corrupted** (offset slabs, glitching
 * columns, white static). Each place mixes at least two; the Archive all three, by how far the
 * flood has taken it. Pure and seeded.
 */
import type { Rgb } from '#lib/content/locations';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { Motion, type Voxel } from '#lib/engine/voxels/block';
import type { Random } from '#lib/engine/voxels/shapes';
import { strut } from './blocks';

export type Material = NonNullable<Voxel['kind']>;
const STATIC: Rgb = [0.92, 0.96, 1];
const RUST: Rgb = [0.34, 0.1, 0.04];
const GLOW: Rgb = [1, 0.34, 0.1];

/** A voxel's size on each axis. */
const sizeOf = ({ s = 1 }: Voxel): Vec3Tuple => (typeof s === 'number' ? [s, s, s] : [...s]);

/** The voxels, made as `kind` (their looks are the place's own). */
export const made = (kind: Material, voxels: readonly Voxel[]): Voxel[] => voxels.map((v) => ({ ...v, kind }));

/**
 * Corrupted: a share of the cubes slip off their grid (offset slabs, widened along one axis),
 * a share go to white static that blinks, and the rest are as they were.
 */
export const corrupted = (voxels: readonly Voxel[], random: Random, share = 0.4): Voxel[] =>
    voxels.map((v): Voxel => {
        const roll = random();
        if (roll > share) return { ...v, kind: 'corrupted' };
        const axis = Math.floor(random() * 3);
        const slip = (random() < 0.5 ? -1 : 1) * (0.35 + random() * 0.8);
        const p: Vec3Tuple = [...v.p];
        p[axis] += slip;
        if (roll < share * 0.35)
            return {
                ...v,
                p,
                kind: 'corrupted',
                c: STATIC,
                e: 1.2,
                m: Motion.Blink,
                p1: 4 + random() * 8
            };
        const s = sizeOf(v);
        s[axis] *= 1.6 + random();
        return { ...v, p, s, kind: 'corrupted' };
    });

/** Grown: what stood is taken by roots: rust-coloured, glowing dully, and tapering up. */
export const grown = (voxels: readonly Voxel[], random: Random): Voxel[] =>
    voxels.map((v) => {
        const warm = random() < 0.2;
        const fit = 0.8 + random() * 0.3;
        return {
            ...v,
            kind: 'grown',
            c: warm ? GLOW : RUST,
            e: warm ? 0.5 : (v.e ?? 0) * 0.4,
            s: sizeOf(v).map((n) => n * fit) as Vec3Tuple
        };
    });

/** Roots down through a place from where it is high to the floor, `count` of them across `from`..`to`. */
export const roots = (from: Vec3Tuple, to: Vec3Tuple, count: number, height: number, random: Random): Voxel[] =>
    Array.from({ length: count }, (_, i) => {
        const t = (i + random() * 0.5) / count;
        const x = from[0] + (to[0] - from[0]) * t;
        const z = from[2] + (to[2] - from[2]) * t;
        const sway = (random() - 0.5) * 6;
        return made('grown', [
            ...strut([x, height, z], [x + sway, height * 0.5, z + sway * 0.5], 0.9, { c: RUST }),
            ...strut([x + sway, height * 0.5, z + sway * 0.5], [x + sway * 1.6, 0, z], 0.55, {
                c: GLOW,
                e: 0.5,
                m: Motion.Pulse,
                p1: 0.12,
                p2: i * 0.7
            })
        ]);
    }).flat();

/**
 * How far the flood has taken something standing at `x` (0 clean, 1 all taken), along a hall from
 * `start` to `end`: the way in is real, the middle corrupted, the core grown.
 */
export const floodAt = (x: number, start: number, end: number) => Math.min(1, Math.max(0, (x - start) / (end - start)));

/** Which material the flood leaves at depth `flood` (0 to 1). */
export const materialAt = (flood: number): Material => (flood < 0.35 ? 'real' : flood < 0.7 ? 'corrupted' : 'grown');

/** The voxels made as the flood has them from `start` to `end` along x. */
export const flooded = (voxels: readonly Voxel[], start: number, end: number, random: Random): Voxel[] => {
    const at = (kind: Material) => voxels.filter((v) => materialAt(floodAt(v.p[0], start, end)) === kind);
    return [...made('real', at('real')), ...corrupted(at('corrupted'), random, 0.45), ...grown(at('grown'), random)];
};

/** The kinds a set of voxels is made of. */
export const kindsOf = (voxels: readonly Voxel[]): Set<Material> => new Set(voxels.flatMap((v) => (v.kind ? [v.kind] : [])));
