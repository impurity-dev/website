import type { Make } from '#lib/core/make';
/**
 * THE FOUNDRY: where things were built. A forge floor split by channels of molten metal,
 * and a bay for each project, each with the thing itself standing in it.
 */
import { corrupted, made } from './material';
import type { SceneContext } from '@babylonjs/lite';
import { childPath, lookup, walk, type FsDir, sectionPath } from '#lib/content/fs';
import type { Rgb } from '#lib/content/locations';
import type { VoxelFactory } from '#lib/engine/voxels/factory';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { ball, box, ring, strut } from './blocks';
import { PlaceRealm, type PlaceLayout, type Prop, type PlaceRealmProps } from './place-realm';
import type { RealmTheme } from '#lib/engine/scene/realm';
import { catenary, motes, Motion, polylinePoints, type Random } from '#lib/engine/voxels/shapes';
import type { Voxel } from '#lib/engine/voxels/block';

export const PROJECTS_THEME: RealmTheme = {
    accent: [0.1, 0.9, 1],
    fogColor: [0.006, 0.024, 0.03],
    fogDensity: 0.0095,
    clearColor: [0.003, 0.014, 0.019]
};

const ROOT = sectionPath('projects');
const IRON: Rgb = [0.03, 0.042, 0.05];
const PLATE: Rgb = [0.05, 0.065, 0.075];
const CYAN: Rgb = [0.1, 0.9, 1];
const PALE: Rgb = [0.75, 0.97, 1];
const MOLTEN: Rgb = [1, 0.42, 0.06];

const lit = (e: number, extra: Partial<Voxel> = {}): Partial<Voxel> & { c: Rgb } => ({
    c: CYAN,
    e,
    ...extra
});

type Construct = (at: Vec3Tuple) => Voxel[];

/** What is being forged in a bay. Given out in order; the list repeats if there are more. */
export const CONSTRUCTS: readonly { name: string; build: Construct }[] = [
    {
        // things and the ties between them, held in a frame
        name: 'ontology graph',
        build: ([x, y, z]) => {
            const nodes: Vec3Tuple[] = [
                [x, y + 7, z],
                [x - 1, y + 11, z + 3.4],
                [x + 1, y + 10, z - 3.6],
                [x + 1, y + 3.5, z + 3.2],
                [x - 1, y + 4, z - 3],
                [x, y + 12.5, z - 0.5]
            ];
            return [
                ...nodes.flatMap((n, i) => ball(n, i ? 0.95 : 1.6, 0.42, lit(i ? 0.9 : 1.5, { m: Motion.Bob, p1: 0.25, p2: 0.7 + i * 0.1 }))),
                ...[1, 2, 3, 4, 5].flatMap((i) => strut(nodes[0], nodes[i], 0.22, lit(0.8), true)),
                ...strut(nodes[1], nodes[5], 0.18, lit(0.5), true),
                ...strut(nodes[3], nodes[4], 0.18, lit(0.5), true)
            ];
        }
    },
    {
        // a run held steady in a gimbal, ready to be played again
        name: 'replay gimbal',
        build: ([x, y, z]) => [
            ...ring([x, y + 8, z], 5, 'zy', 0.55, { c: PLATE }),
            ...ring([x, y + 8, z], 4, 'xy', 0.4, lit(0.8, { m: Motion.Pulse, p1: 0.2, p2: 1 })),
            ...ring([x, y + 8, z], 3, 'xz', 0.4, lit(1, { m: Motion.Pulse, p1: 0.2, p2: 3 })),
            ...box([x, y + 6.8, z], [3, 3, 3], 0.8, lit(1.5, { m: Motion.Bob, p1: 0.4, p2: 1.2 })),
            ...[-1, 1].flatMap((s) => strut([x, y, z + s * 5], [x, y + 8, z + s * 5], 0.6, { c: PLATE }))
        ]
    },
    {
        // matched blocks that stack any way you like
        name: 'construct stack',
        build: ([x, y, z]) =>
            (
                [
                    [0, -2.7, 0],
                    [0, 0, 0],
                    [0, 2.7, 0],
                    [0, -1.35, 1],
                    [0, 1.35, 1],
                    [0, 0, 2],
                    [0, 0, 3.5]
                ] as const
            ).flatMap(([dx, dz, level], i) => [
                ...box([x + dx, y + 1 + level * 2.7, z + dz], [3, 3, 3], 0.82, {
                    c: i % 3 === 0 ? CYAN : PLATE,
                    e: i % 3 === 0 ? 0.65 : 0,
                    m: level > 3 ? Motion.Bob : Motion.Static,
                    p1: 0.7,
                    p2: 0.9
                }),
                ...box([x + dx - 1.4, y + 1.9 + level * 2.7, z + dz], [1, 1, 1], 0.5, lit(1.5))
            ])
    },
    {
        // the old heavy thing coming apart into light pieces
        name: 'rebuild',
        build: ([x, y, z]) => [
            ...box([x, y, z + 2.6], [4, 9, 4], 0.9, { c: IRON }),
            ...(
                [
                    [-2.5, 4],
                    [-4.5, 7],
                    [-2, 9.5],
                    [-4.8, 10.5],
                    [-1, 12],
                    [-3.8, 2]
                ] as const
            ).flatMap(([dz, h], i) => [
                ...box([x, y + h, z + dz], [2, 2, 2], 0.75, lit(0.8, { m: Motion.Bob, p1: 0.5, p2: 0.7 + i * 0.2 })),
                ...strut([x, y + 5, z + 1], [x, y + h + 0.8, z + dz], 0.18, lit(0.5), true)
            ])
        ]
    },
    {
        // a globe of services, circled by what it knows of them
        name: 'service globe',
        build: ([x, y, z]) => [
            ...ring([x, y + 8, z], 4.2, 'zy', 0.35, lit(0.7)),
            ...ring([x, y + 8, z], 4.2, 'xy', 0.35, lit(0.7)),
            ...ring([x, y + 8, z], 4.2, 'xz', 0.35, lit(0.7)),
            ...ball([x, y + 8, z], 2, 0.5, lit(1.1, { m: Motion.Pulse, p1: 0.2 })),
            ...Array.from({ length: 22 }, (_, i): Voxel => ({
                p: [x + Math.cos(i * 2.4) * 5.6, y + 8 + Math.sin(i * 1.7) * 3.4, z + Math.sin(i * 2.4) * 5.6],
                s: 0.55,
                c: PALE,
                e: 1.2,
                m: Motion.Bob,
                p1: 0.5,
                p2: 0.6 + (i % 5) * 0.2
            }))
        ]
    }
];

/** Bay `i` of `count`: a shallow curve across the floor, first on the left. */
export const baySlot = (i: number, count: number) => {
    const across = count > 1 ? 0.5 - i / (count - 1) : 0;
    return { x: 28 - across * across * 54, z: across * 74 };
};

export const foundryScenery = (bays: readonly { x: number; z: number }[], random: Random): Voxel[] => {
    const voxels: Voxel[] = [];
    const crucible: Vec3Tuple = [52, 26, 0];
    // floor plates, with a molten channel run from the crucible to every bay
    for (let x = -42; x <= 62; x++) {
        for (let z = -52; z <= 52; z++) {
            voxels.push({
                p: [x, -1 + (random() - 0.5) * 0.12, z],
                s: 0.97,
                c: (Math.floor(x / 6) + Math.floor(z / 6)) % 2 ? PLATE : IRON
            });
        }
    }
    for (const bay of bays) {
        polylinePoints(
            [
                [52, -0.2, 0],
                [bay.x + 12, -0.2, bay.z * 0.35],
                [bay.x + 4, -0.2, bay.z]
            ],
            0.8
        ).forEach((p, k) =>
            voxels.push({
                p,
                s: [1.1, 0.5, 1.1],
                c: MOLTEN,
                e: 0.9,
                m: Motion.Pulse,
                p1: 0.2,
                p2: k * 0.45
            })
        );
    }
    // the crucible, tipped, pouring
    voxels.push(...box([crucible[0], crucible[1], 0], [9, 8, 9], 1.1, { c: IRON }));
    voxels.push(...ring([crucible[0], crucible[1] + 9, 0], 5.4, 'xz', 0.8, { c: MOLTEN, e: 1.2 }));
    for (let i = 0; i < 90; i++) {
        voxels.push({
            p: [crucible[0] - 5 + (random() - 0.5), random() * crucible[1], (random() - 0.5) * 1.6],
            s: 0.4 + random() * 0.5,
            c: MOLTEN,
            e: 1.4 + random(),
            m: Motion.Fall,
            p1: 9 + random() * 6,
            p2: crucible[1]
        });
    }
    // gantries overhead, chains hanging from them, and walls of pipework
    for (let x = -8; x <= 56; x += 16) {
        for (let z = -52; z <= 52; z++) {
            voxels.push({ p: [x, 36, z], s: [1.4, 1, 1], c: IRON });
            if (z % 4 === 0) voxels.push({ p: [x, 34.8, z], s: [0.5, 1.4, 0.5], c: PLATE });
        }
    }
    for (let i = 0; i < 22; i++) {
        const x = 14 + random() * 42;
        const z = -46 + random() * 92;
        const from: Vec3Tuple = [x, 36, z];
        const to: Vec3Tuple = [x + (random() - 0.5) * 18, 36, z + (random() - 0.5) * 22];
        polylinePoints(catenary(from, to, 5 + random() * 9, 36), 0.7).forEach((p, k) => voxels.push(k % 12 === 0 ? { p, s: 0.45, c: CYAN, e: 1 } : { p, s: 0.3, c: PLATE }));
    }
    for (let y = 0; y <= 40; y += 2) {
        for (let z = -54; z <= 54; z += 2) {
            const pipe = z % 12 === 0 || y % 14 === 0;
            const lamp = !pipe && random() < 0.02;
            voxels.push({
                p: [64 - (pipe ? 1.6 : 0), y, z],
                s: pipe ? 1.5 : 1.9,
                c: lamp ? CYAN : pipe ? PLATE : IRON,
                e: lamp ? 1 : 0,
                m: lamp ? Motion.Blink : Motion.Static,
                p1: 0.2 + random()
            });
        }
    }
    voxels.push(
        ...motes(300, random, {
            minRadius: 6,
            maxRadius: 55,
            minY: 0,
            maxY: 30,
            size: [0.08, 0.2],
            color: () => MOLTEN,
            e: [0.6, 1.8],
            // sparks rising off the floor
            motion: () => ({ m: Motion.Fall, p1: -(1 + random() * 2.4), p2: 34 })
        })
    );
    return voxels;
};

export const foundryLayout = (random: Random = Math.random): PlaceLayout => {
    const dirs = (lookup(ROOT) as FsDir).children.filter((c): c is FsDir => c.kind === 'dir');
    const bays = dirs.map((_, i) => baySlot(i, dirs.length));
    const props: Prop[] = [];
    dirs.forEach((dir, i) => {
        const path = childPath(ROOT, dir.name);
        const { x, z } = bays[i];
        // names stepped up toward the middle, low at both ends (out of the corner panels' way)
        const far = Math.abs(i - (dirs.length - 1) / 2) < 1;
        const end = i === 0 || i === dirs.length - 1;
        props.push({
            path,
            at: [x, 8, z],
            top: far ? 19.5 : end ? 15.5 : 18,
            voxels: [
                ...made('real', [...box([x, -0.6, z], [11, 2, 11], 1, { c: IRON }), ...ring([x, 1.6, z], 6.4, 'xz', 0.45, lit(0.4, { m: Motion.Pulse, p1: 0.1 }))]),
                // real machines, built; the last one has gone wrong
                ...(i === dirs.length - 1
                    ? corrupted(CONSTRUCTS[i % CONSTRUCTS.length].build([x, 1.6, z]), random)
                    : made('real', CONSTRUCTS[i % CONSTRUCTS.length].build([x, 1.6, z])))
            ]
        });
        for (const { path: file, node } of walk(path, true)) {
            if (node.kind !== 'file') continue;
            // the write-up on the left, what it is made of on the right
            const readme = node.name === 'README.md';
            const at: Vec3Tuple = [x - 7, 3, z + (readme ? 5.5 : -5.5)];
            const shape = readme
                ? [
                      // a blueprint on a drafting stand
                      ...box([at[0], 0, at[2]], [2, 3, 2], 0.7, { c: IRON }),
                      ...box([at[0], 2.4, at[2]], [1, 5, 6], 0.62, { c: PALE, e: 0.55 })
                  ]
                : Array.from({ length: Math.max(1, node.lines.length) }, (_, n) => box([at[0], n * 1.5, at[2]], [3, 2, 4], 0.62, n % 2 ? lit(0.7) : { c: PLATE })).flat();
            props.push({ path: file, at, top: readme ? 7.4 : 7.6, voxels: made('real', shape) });
        }
    });
    return {
        root: ROOT,
        scenery: made('real', foundryScenery(bays, random)),
        props,
        overview: { position: [-52, 21, 0], target: [24, 7, 0] },
        dirView: ({ at: [x, , z] }) => ({
            position: [x - 31, 17, z * 0.82],
            target: [x - 2, 6.5, z]
        })
    };
};

export const createProjectsRealm = (
    scene: SceneContext,
    shaders: ShaderLibrary,
    voxels: VoxelFactory,
    random: Random = Math.random,
    onFight?: PlaceRealmProps['onFight'],
    make?: Make
) => {
    const layout = foundryLayout(random);
    // eslint-disable-next-line no-restricted-syntax -- a create/serve function or static create makes the instance it returns
    return new PlaceRealm({
        make,
        ...layout,
        onFight,
        scene,
        shaders,
        voxels,
        theme: PROJECTS_THEME,
        edge: [0.018, 0.15, 0.18],
        lamps: layout.props
            // a project's own directory, one below the section's
            .filter((p) => p.path.split('/').length === ROOT.split('/').length + 1)
            .map((p) => ({
                path: p.path,
                apex: [p.at[0] - 3, 34, p.at[2]],
                tip: [p.at[0], 0, p.at[2]],
                radius: 7
            })),
        lampTint: [0.35, 0.85, 1],
        patrol: { centre: [26, 0, 0], radius: 26, height: 27, floor: 0 },
        ceiling: 33
    });
};
