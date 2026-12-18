import type { Make } from '#lib/core/make';
/**
 * THE CORTEX: the inside of a mind. A ring of dark tissue over nothing, the brain hanging
 * above it, and wired down from it a memory for every record in `/about`, each shaped
 * after what it holds.
 */
import { made } from './material';
import type { SceneContext } from '@babylonjs/lite';
import { childPath, lookup, type FsDir, sectionPath } from '#lib/content/fs';
import type { Rgb } from '#lib/content/locations';
import type { VoxelFactory } from '#lib/engine/voxels/factory';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { sdSmoothUnion, voxelize } from '#lib/engine/scene/sdf';
import { ball, box, ring, strut } from './blocks';
import { PlaceRealm, type PlaceLayout, type Prop, type PlaceRealmProps } from './place-realm';
import type { RealmTheme } from '#lib/engine/scene/realm';
import { arcSlots } from './slots';
import { figureVoxels } from '#lib/engine/voxels/figure-voxels';
import { bezier, motes, Motion, polylinePoints, type Random } from '#lib/engine/voxels/shapes';
import type { Voxel } from '#lib/engine/voxels/block';

export const ABOUT_THEME: RealmTheme = {
    accent: [0.62, 0.25, 1],
    fogColor: [0.022, 0.008, 0.036],
    fogDensity: 0.0095,
    clearColor: [0.014, 0.004, 0.024]
};

const ROOT = sectionPath('about');
const BRAIN_CENTRE: Vec3Tuple = [44, 31, 0];
const BRAIN_RADII: Vec3Tuple = [12, 9, 17];
const FLESH_DARK: Rgb = [0.08, 0.02, 0.1];
const FLESH_LIGHT: Rgb = [0.2, 0.05, 0.24];
const SYNAPSE: Rgb = [0.85, 0.45, 1];
const PALE: Rgb = [0.93, 0.82, 1];
const TISSUE: Rgb = [0.045, 0.018, 0.062];

/** The brain about its own centre: two folded hemispheres and the stem beneath. */
export const brainSdf = (x: number, y: number, z: number) => {
    const [rx, ry, rz] = BRAIN_RADII;
    const fold = Math.sin(x * 0.9 + Math.sin(z * 0.7) * 1.6) * Math.sin(y * 1.1 + z * 0.35) * 0.75;
    const hemisphere = (side: number) => {
        const zz = z - side * 0.8;
        const k = Math.hypot(x / rx, y / ry, zz / rz);
        return (k - 1) * Math.min(rx, ry, rz) + fold;
    };
    // the fissure that splits them
    const split = 0.9 - Math.abs(z);
    const lobes = Math.max(Math.min(hemisphere(1), hemisphere(-1)), y > -2 ? split : -1);
    const stem = Math.hypot(x + 2, z) - 2.4;
    return sdSmoothUnion(lobes, Math.max(stem, y + 5, -y - 17), 2);
};

type Shape = (at: Vec3Tuple, lines: number) => Voxel[];

const glow = (e: number, extra: Partial<Voxel> = {}): Partial<Voxel> & { c: Rgb } => ({
    c: SYNAPSE,
    e,
    ...extra
});

/** What each memory looks like, by file name. */
const MEMORIES: Record<string, Shape> = {
    // who this is
    'profile.txt': ([x, y, z]) => figureVoxels([x, y, z], SYNAPSE),
    // many machines, wired every way
    'distributed-systems.md': ([x, y, z]) => {
        const nodes: Vec3Tuple[] = [
            [x, y + 2, z + 3],
            [x, y + 2, z - 3],
            [x + 1, y + 7, z],
            [x - 1, y + 5, z + 4],
            [x - 1, y + 5, z - 4]
        ];
        return [
            ...nodes.flatMap((n, i) => box([n[0], n[1] - 0.8, n[2]], [3, 3, 3], 0.55, glow(i === 2 ? 1.4 : 0.7))),
            ...nodes.flatMap((a, i) => nodes.slice(i + 1).flatMap((b) => strut(a, b, 0.2, glow(0.8), true)))
        ];
    },
    // the areas, turning round one another
    'expertise.txt': ([x, y, z], lines) => [
        ...ball([x, y + 5, z], 1.5, 0.45, glow(1.5)),
        ...ring([x, y + 5, z], 3.4, 'xy', 0.35, glow(0.6)),
        ...ring([x, y + 5, z], 2.6, 'xz', 0.3, glow(0.5)),
        ...Array.from({ length: Math.min(14, lines) }, (_, i): Voxel => {
            const a = (i / Math.min(14, lines)) * Math.PI * 2;
            return {
                p: [x, y + 5 + Math.sin(a) * 3.4, z + Math.cos(a) * 3.4],
                s: 0.8,
                c: PALE,
                e: 1.1,
                m: Motion.Bob,
                p1: 0.3,
                p2: 1 + (i % 3) * 0.3
            };
        })
    ],
    // books, one on another
    'education.txt': ([x, y, z], lines) =>
        Array.from({ length: Math.min(5, lines + 2) }, (_, i) => [
            ...box([x, y + 0.6 + i * 1.5, z + (i % 2 ? 0.6 : -0.4)], [4, 2, 8], 0.6, {
                c: i % 2 ? FLESH_LIGHT : TISSUE
            }),
            ...box([x - 1.4, y + 1.0 + i * 1.5, z + (i % 2 ? 0.6 : -0.4)], [1, 1, 8], 0.55, glow(0.8))
        ]).flat(),
    // a seal for each
    'certifications.txt': ([x, y, z], lines) =>
        Array.from({ length: Math.min(3, lines) }, (_, i) => {
            const c: Vec3Tuple = [x, y + 3 + i * 3.4, z + (i % 2 ? 1.4 : -1.4)];
            return [
                ...ring(c, 1.7, 'zy', 0.45, glow(1.1)),
                ...ring(c, 0.8, 'zy', 0.35, {
                    c: PALE,
                    e: 1.4,
                    m: Motion.Pulse,
                    p1: 0.2,
                    p2: i * 2
                })
            ];
        }).flat(),
    // pages, fanned and drifting
    'publications.txt': ([x, y, z]) =>
        [-1, 0, 1].flatMap((leaf) =>
            box([x + leaf * 0.9, y + 2.5 + Math.abs(leaf), z + leaf * 2.4], [1, 8, 5], 0.6, {
                c: PALE,
                e: leaf === 0 ? 0.9 : 0.35,
                m: Motion.Bob,
                p1: 0.35,
                p2: 0.8 + leaf * 0.2
            })
        ),
    // a cup
    'awards.txt': ([x, y, z]) => [
        ...box([x, y + 0.4, z], [4, 2, 4], 0.6, { c: TISSUE }),
        ...strut([x, y + 1.8, z], [x, y + 4, z], 0.6, glow(0.5)),
        ...[1.2, 1.9, 2.4, 2.7, 2.8].flatMap((r, i) => ring([x, y + 4.4 + i * 0.7, z], r, 'xz', 0.5, glow(0.9))),
        ...[-1, 1].flatMap((s) => ring([x, y + 6, z + s * 3.2], 1.1, 'zy', 0.35, glow(0.7)))
    ]
};

const fallback: Shape = ([x, y, z]) => ball([x, y + 4, z], 2, 0.5, glow(0.9));

export const aboutScenery = (nodes: readonly Prop[], random: Random): Voxel[] => {
    const voxels: Voxel[] = [];
    // the floor: a disc of tissue, folded, breaking up at its rim
    for (let x = -40; x <= 46; x++) {
        for (let z = -48; z <= 48; z++) {
            const r = Math.hypot((x - 6) * 0.95, z * 0.82);
            if (r > 40 + Math.sin(x * 0.4 + z * 0.3) * 3 || (r > 34 && random() < 0.35)) continue;
            const fold = Math.sin(x * 0.3 + Math.sin(z * 0.21) * 2);
            const vein = Math.abs(fold) < 0.09;
            voxels.push({
                p: [x, fold * 0.5 - 0.8, z],
                s: 0.96,
                c: vein ? SYNAPSE : TISSUE,
                e: vein ? 0.18 : 0,
                m: Motion.Pulse,
                p1: 0.05,
                p2: r * 0.35
            });
        }
    }
    // the brain overhead
    const [bx, by, bz] = BRAIN_CENTRE;
    const [rx, , rz] = BRAIN_RADII;
    for (const v of voxelize(brainSdf, {
        minX: -rx - 2,
        maxX: rx + 2,
        minY: -17,
        maxY: 11,
        minZ: -rz - 2,
        maxZ: rz + 2
    })) {
        if (!v.shell) continue;
        const spark = random() < 0.045;
        voxels.push({
            p: [bx + v.x, by + v.y, bz + v.z],
            s: 0.96,
            c: spark ? SYNAPSE : (v.x + v.y) % 3 === 0 ? FLESH_LIGHT : FLESH_DARK,
            e: spark ? 1.6 : 0,
            m: spark ? Motion.Blink : Motion.Pulse,
            p1: spark ? 0.4 + random() * 1.6 : 0.05,
            p2: v.y * 0.4 + v.z * 0.15
        });
    }
    // a nerve from the stem to every memory, carrying pulses down to it
    for (const node of nodes) {
        const start: Vec3Tuple = [bx - 3, by - 12, bz];
        const end: Vec3Tuple = [node.at[0] + 2, 0, node.at[2]];
        polylinePoints(bezier(start, [start[0] - 4, 4, start[2] + (end[2] - start[2]) * 0.4], [end[0] + 9, -1, end[2]], end, 48), 0.55).forEach((p, k) =>
            voxels.push({
                p,
                s: k % 9 === 0 ? 0.55 : 0.34,
                c: k % 9 === 0 ? SYNAPSE : FLESH_LIGHT,
                e: k % 9 === 0 ? 1.1 : 0.12,
                m: Motion.Pulse,
                p1: 0.25,
                p2: k * 0.4
            })
        );
    }
    voxels.push(
        ...motes(380, random, {
            minRadius: 10,
            maxRadius: 70,
            minY: -6,
            maxY: 44,
            size: [0.1, 0.24],
            color: () => SYNAPSE,
            e: [0.4, 1.4],
            motion: () => ({ m: Motion.Orbit, p1: 0.015 + random() * 0.04 })
        })
    );
    return voxels;
};

export const aboutLayout = (random: Random = Math.random): PlaceLayout => {
    const files = (lookup(ROOT) as FsDir).children;
    const slots = arcSlots(files.length);
    const props: Prop[] = files.map((file, i) => {
        const { x, z, base } = slots[i];
        const shape = MEMORIES[file.name] ?? fallback;
        const lines = file.kind === 'file' ? file.lines.length : file.children.length;
        return {
            path: childPath(ROOT, file.name),
            at: [x, base + 5, z],
            top: base + 11.5,
            voxels: [
                // the plinth is built, what stands on it grew
                ...made('real', box([x, base - 1.2, z], [7, 2, 7], 0.9, { c: TISSUE })),
                ...made('grown', [...ring([x, base + 0.7, z], 3.6, 'xz', 0.35, glow(0.45)), ...shape([x, base + 0.8, z], lines)])
            ]
        };
    });
    return {
        root: ROOT,
        // its memories are the finest things in any place: more cells to a unit than elsewhere
        scale: 3.5,
        scenery: made('grown', aboutScenery(props, random)),
        props,
        overview: { position: [-50, 20, 0], target: [14, 8, 0] }
    };
};

export const createAboutRealm = (
    scene: SceneContext,
    shaders: ShaderLibrary,
    voxels: VoxelFactory,
    random: Random = Math.random,
    onFight?: PlaceRealmProps['onFight'],
    make?: Make
) => {
    const layout = aboutLayout(random);
    // eslint-disable-next-line no-restricted-syntax -- a create/serve function or static create makes the instance it returns
    return new PlaceRealm({
        make,
        ...layout,
        onFight,
        scene,
        shaders,
        voxels,
        theme: ABOUT_THEME,
        edge: [0.11, 0.045, 0.18],
        lamps: layout.props.map((p) => ({
            path: p.path,
            apex: [p.at[0] + 4, 34, p.at[2] * 0.7],
            tip: [p.at[0], 0, p.at[2]],
            radius: 4.5
        })),
        lampTint: [0.7, 0.45, 1],
        patrol: { centre: [30, 0, 0], radius: 24, height: 30, floor: 0 }
    });
};
