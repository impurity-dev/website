import type { Make } from '#lib/core/make';
/**
 * THE SIGNAL: the one place that reaches outside. A rock in a still, pale sea under a
 * transmitter mast, broadcasting; every way of reaching you is a beacon at its foot.
 */
import { corrupted, made } from './material';
import type { SceneContext } from '@babylonjs/lite';
import { childPath, lookup, type FsDir, sectionPath } from '#lib/content/fs';
import type { Rgb } from '#lib/content/locations';
import type { VoxelFactory } from '#lib/engine/voxels/factory';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { ball, box, ring, strut } from './blocks';
import { PlaceRealm, type PlaceLayout, type Prop, type PlaceRealmProps } from './place-realm';
import type { RealmTheme } from '#lib/engine/scene/realm';
import { motes, Motion, type Random } from '#lib/engine/voxels/shapes';
import type { Voxel } from '#lib/engine/voxels/block';

export const CONTACT_THEME: RealmTheme = {
    accent: [0.75, 0.9, 1],
    fogColor: [0.026, 0.032, 0.044],
    fogDensity: 0.0095,
    clearColor: [0.018, 0.022, 0.031]
};

const ROOT = sectionPath('contact');
const STEEL: Rgb = [0.09, 0.11, 0.14];
const ROCK: Rgb = [0.045, 0.052, 0.065];
const ICE: Rgb = [0.75, 0.9, 1];
const BEACON: Rgb = [1, 0.18, 0.18];

const MAST = { x: 30, top: 66, spread: 9 } as const;

export const signalScenery = (random: Random): Voxel[] => {
    const voxels: Voxel[] = [];
    // the rock, and the sea round it
    for (let x = -44; x <= 70; x++) {
        for (let z = -56; z <= 56; z++) {
            const r = Math.hypot((x - 16) * 0.9, z) + Math.sin(x * 0.37 + z * 0.23) * 2.5;
            if (r < 27) {
                const top = Math.round((1 - Math.max(0, r - 17) / 10) * 2 - 1.6);
                voxels.push({ p: [x, top + (random() - 0.5) * 0.2, z], s: 0.97, c: ROCK });
            } else if ((x + z) % 2 === 0) {
                voxels.push({
                    p: [x, -4 + Math.sin(x * 0.2) * Math.cos(z * 0.17), z],
                    s: [1.9, 1, 1.9],
                    c: [0.02, 0.028, 0.045],
                    e: 0.1,
                    m: Motion.Pulse,
                    p1: 0.1,
                    p2: r * 0.35
                });
            }
        }
    }
    // the mast: four legs drawing together, braced all the way up
    const corners: [number, number][] = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
    ];
    const legAt = ([cx, cz]: [number, number], y: number): Vec3Tuple => {
        const spread = MAST.spread * (1 - y / MAST.top) + 0.8 * (y / MAST.top);
        return [MAST.x + cx * spread, y, cz * spread];
    };
    corners.forEach((corner, i) => {
        const next = corners[(i + 1) % 4];
        voxels.push(...strut(legAt(corner, 0), legAt(corner, MAST.top), 0.8, { c: STEEL }));
        for (let y = 0; y < MAST.top - 8; y += 8) {
            voxels.push(...strut(legAt(corner, y), legAt(next, y + 8), 0.35, { c: STEEL }));
            voxels.push(...strut(legAt(corner, y + 8), legAt(next, y + 8), 0.4, { c: STEEL }));
        }
    });
    voxels.push(
        ...ball([MAST.x, MAST.top + 2, 0], 1.8, 0.5, {
            c: BEACON,
            e: 2.4,
            m: Motion.Blink,
            p1: 0.6
        })
    );
    // what it sends: rings widening away from it
    for (const height of [26, 40, 54]) {
        for (let i = 0; i < 170; i++) {
            const a = (i / 170) * Math.PI * 2;
            voxels.push({
                p: [MAST.x + Math.cos(a) * 3, height, Math.sin(a) * 3],
                s: 0.42,
                c: ICE,
                e: 1.1,
                m: Motion.Ring,
                p1: 8 + height * 0.05,
                p2: 58
            });
        }
    }
    // two dishes, listening
    for (const side of [-1, 1]) {
        const c: Vec3Tuple = [MAST.x - 3, 18 + side * 3, side * 12];
        for (const [r, depth] of [
            [5, 0],
            [3.8, 0.9],
            [2.4, 1.6],
            [1, 2]
        ]) {
            voxels.push(...ring([c[0] + depth, c[1], c[2]], r, 'zy', 0.65, { c: STEEL }));
        }
        voxels.push(...strut([c[0] + 2, c[1], c[2]], [MAST.x, c[1], side * 4], 0.45, { c: STEEL }));
        voxels.push({
            p: [c[0] - 3, c[1], c[2]],
            s: 0.9,
            c: ICE,
            e: 1.8,
            m: Motion.Pulse,
            p1: 0.3,
            p2: side
        });
    }
    voxels.push(
        ...motes(450, random, {
            minRadius: 8,
            maxRadius: 80,
            minY: -4,
            maxY: 55,
            size: [0.08, 0.22],
            color: () => ICE,
            e: [0.4, 1.4],
            motion: () => ({ m: Motion.Fall, p1: 0.4 + random() * 0.9, p2: 60 })
        })
    );
    return voxels;
};

export const signalLayout = (random: Random = Math.random): PlaceLayout => {
    const files = (lookup(ROOT) as FsDir).children;
    const props: Prop[] = files.map((file, i) => {
        const across = files.length > 1 ? 0.5 - i / (files.length - 1) : 0;
        const [x, z] = [6, across * Math.min(30, (files.length - 1) * 11)];
        return {
            path: childPath(ROOT, file.name),
            at: [x, 6, z],
            top: 13,
            voxels: [
                ...made('real', [...box([x, -0.4, z], [6, 3, 6], 0.9, { c: STEEL }), ...strut([x, 2.4, z], [x, 6, z], 0.6, { c: STEEL })]),
                // a beacon, calling, gone wrong
                ...corrupted(
                    [
                        ...ball([x, 8, z], 2.1, 0.5, {
                            c: ICE,
                            e: 1.3,
                            m: Motion.Pulse,
                            p1: 0.22,
                            p2: i * 2
                        }),
                        ...ring([x, 8, z], 3.4, 'zy', 0.3, {
                            c: ICE,
                            e: 0.6,
                            m: Motion.Pulse,
                            p1: 0.3,
                            p2: i + 3
                        }),
                        ...strut([x + 2, 4, z], [MAST.x - 5, 12, z * 0.3], 0.26, { c: ICE, e: 0.5 }, true)
                    ],
                    random,
                    0.3
                )
            ]
        };
    });
    return {
        root: ROOT,
        scenery: corrupted(signalScenery(random), random, 0.25),
        props,
        overview: { position: [-40, 15, 0], target: [18, 14, 0] }
    };
};

export const createContactRealm = (
    scene: SceneContext,
    shaders: ShaderLibrary,
    voxels: VoxelFactory,
    random: Random = Math.random,
    onFight?: PlaceRealmProps['onFight'],
    make?: Make
) => {
    const layout = signalLayout(random);
    // eslint-disable-next-line no-restricted-syntax -- a create/serve function or static create makes the instance it returns
    return new PlaceRealm({
        make,
        ...layout,
        onFight,
        scene,
        shaders,
        voxels,
        theme: CONTACT_THEME,
        edge: [0.09, 0.13, 0.17],
        lamps: layout.props.map((p) => ({
            path: p.path,
            apex: [p.at[0], 40, p.at[2]],
            tip: [p.at[0], 0, p.at[2]],
            radius: 5
        })),
        patrol: { centre: [14, 0, 0], radius: 22, height: 26, floor: 0 }
    });
};
