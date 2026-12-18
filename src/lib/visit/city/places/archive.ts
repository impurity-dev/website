import type { Make } from '#lib/core/make';
/**
 * THE ARCHIVE: a flooded hall of records, and a place rather than an exhibit. It is the
 * `/experience` directory made solid: one vault for each job, newest nearest the way in,
 * and inside each an object for every file. What the shell does there, the hall answers.
 */
import type { SceneContext } from '@babylonjs/lite';
import { childPath, isHidden, lookup, parentPath, walk, type FsDir, sectionPath } from '#lib/content/fs';
import { RESUME, type Job } from '#lib/content/resume';
import type { Rgb } from '#lib/content/locations';
import type { VoxelFactory } from '#lib/engine/voxels/factory';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { ball, box, strut } from './blocks';
import { flooded, made, roots } from './material';
import { PlaceRealm, type PlaceLayout, type Prop, type PlaceRealmProps } from './place-realm';
import type { RealmTheme } from '#lib/engine/scene/realm';
import { catenary, motes, Motion, polylinePoints, type Random } from '#lib/engine/voxels/shapes';
import type { Voxel } from '#lib/engine/voxels/block';

export const EXPERIENCE_THEME: RealmTheme = {
    accent: [1, 0.62, 0.12],
    fogColor: [0.035, 0.019, 0.007],
    fogDensity: 0.011,
    clearColor: [0.022, 0.012, 0.004]
};

export const HALL = {
    /** The hall runs along +X from behind the way in to the sealed core. */
    start: -72,
    /** Walls stand this far either side of the channel. */
    wall: 31,
    height: 46,
    first: 22,
    spacing: 30,
    /** A vault's arch stands this far from the middle of the hall. */
    mouth: 17,
    arch: { halfWidth: 9, height: 20 }
} as const;

const ROOT = sectionPath('experience');
const STONE: Rgb = [0.045, 0.033, 0.022];
const DARK: Rgb = [0.022, 0.016, 0.011];
const BRASS: Rgb = [0.12, 0.072, 0.022];
const AMBER: Rgb = [1, 0.62, 0.12];
const PALE: Rgb = [1, 0.86, 0.62];
const WATER: Rgb = [0.09, 0.05, 0.012];
const CACHE: Rgb = [1, 0.16, 0.1];

export type Vault = {
    /** Its directory. */
    path: string;
    x: number;
    /** Which wall it opens from: +1 is the left, looking down the hall. */
    side: 1 | -1;
};

export const vaultDirs = (root: FsDir | undefined = lookup(ROOT) as FsDir | undefined) => (root?.children ?? []).filter((c): c is FsDir => c.kind === 'dir');

export const vaultPlaces = (dirs = vaultDirs()): Vault[] =>
    dirs.map((d, i) => ({
        path: childPath(ROOT, d.name),
        x: HALL.first + i * HALL.spacing,
        side: i % 2 === 0 ? 1 : -1
    }));

export const hallEnd = (vaults: readonly Vault[]) => (vaults.at(-1)?.x ?? HALL.first) + HALL.spacing;

/** Whole years a job lasted, from its period, 1 to 5. */
export const tenure = (period: string, now = 2026) => {
    const [from, to] = period.match(/\d{4}/g) ?? [];
    const end = to ? Number(to) : /now/i.test(period) ? now : Number(from);
    return Math.min(5, Math.max(1, end - Number(from) || 1));
};

/** Where in its vault each file's object stands; files not named here go to the side. */
const SLOTS: Record<string, { along: number; deep: number; top: number }> = {
    'role.txt': { along: -5.5, deep: 2, top: 8 },
    'highlights.log': { along: 0, deep: 3, top: 10 },
    'details.log': { along: 5.5, deep: 2, top: 7.5 }
};

/**
 * How high a vault's name hangs, by its rank on its wall (nearest first): the second higher than
 * the first, the third (far down the hall, by the vanishing point) low under them both.
 */
const RANK_TOPS = [12.5, 26, 4] as const;

/** Where the object for a path stands: the middle of it, and the height of its top. */
export const placeOf = (path: string, vaults: readonly Vault[]): { at: Vec3Tuple; top: number } | undefined => {
    const vault = vaults.find((v) => v.path === path);
    if (vault) {
        // down the hall the vaults on one wall line up and close on one another from eye height:
        // each one's name hangs higher than the nearer one on its wall
        const rank = Math.floor(vaults.indexOf(vault) / 2);
        return {
            at: [vault.x, 8, vault.side * HALL.mouth],
            top: RANK_TOPS[Math.min(rank, RANK_TOPS.length - 1)]
        };
    }
    const home = vaults.find((v) => v.path === parentPath(path));
    if (home) {
        const name = path.slice(path.lastIndexOf('/') + 1);
        const slot = isHidden(name)
            ? // low at the front, between the plinths: out of the way, not out of sight
              { along: -2.8, deep: 0.3, top: 3.4 }
            : (SLOTS[name] ?? { along: -7, deep: 7, top: 5 });
        // "along" runs left to right as seen from the aisle
        const x = home.x + slot.along * home.side;
        return { at: [x, slot.top * 0.55, home.side * (HALL.mouth + slot.deep)], top: slot.top };
    }
    // what lies loose in the hall, by the way in
    if (path === `${ROOT}/README.txt`) return { at: [6, 2.5, 9], top: 5 };
    if (path === `${ROOT}/.note`) return { at: [9, 1.5, -11], top: 3.2 };
    return undefined;
};

type Builder = (p: Vec3Tuple, extra?: Partial<Voxel>) => void;
const into =
    (voxels: Voxel[]): Builder =>
    (p, extra = {}) =>
        voxels.push({ p, c: STONE, ...extra });

/** The thing that stands for one file. */
export const fileVoxels = (path: string, vaults: readonly Vault[], lines: number): Voxel[] => {
    const place = placeOf(path, vaults);
    if (!place) return [];
    const [x, , z] = place.at;
    const name = path.slice(path.lastIndexOf('/') + 1);
    const voxels: Voxel[] = [];
    const put = into(voxels);

    if (isHidden(name)) {
        // a cache: a small sealed box that someone tucked out of sight
        for (let i = -1; i <= 1; i++) {
            for (let j = 0; j <= 2; j++) {
                for (let k = -1; k <= 1; k++) {
                    if (Math.abs(i) + Math.abs(k) + Math.abs(j - 1) < 2) continue;
                    put([x + i * 0.7, 0.9 + j * 0.7, z + k * 0.7], { s: 0.66, c: DARK });
                }
            }
        }
        put([x, 1.6, z], { s: 0.9, c: CACHE, e: 2.2, m: Motion.Pulse, p1: 0.25, p2: 0 });
        return voxels;
    }
    // every other file stands on a plinth
    for (let i = -2; i <= 2; i++) {
        for (let k = -2; k <= 2; k++) {
            put([x + i * 0.8, 0.8, z + k * 0.8], { s: [0.78, 1.4, 0.78], c: DARK });
        }
    }
    if (name === 'role.txt') {
        // a record crystal, turning over the plinth
        for (let j = -4; j <= 4; j++) {
            const r = 4 - Math.abs(j);
            for (let i = -r; i <= r; i++) {
                for (const k of [-(r - Math.abs(i)), r - Math.abs(i)]) {
                    put([x + i * 0.45, 5.2 + j * 0.55, z + k * 0.45], {
                        s: 0.42,
                        c: (i + j + k) % 3 === 0 ? PALE : AMBER,
                        e: (i + j) % 2 === 0 ? 1.1 : 0.35,
                        m: Motion.Bob,
                        p1: 0.35,
                        p2: 0.9
                    });
                }
            }
        }
    } else if (name === 'highlights.log') {
        // one tablet for each thing worth reading
        for (let n = 0; n < Math.max(1, lines); n++) {
            const y = 2.4 + n * 2.5;
            for (let i = -3; i <= 3; i++) {
                for (let j = 0; j < 3; j++) {
                    const edge = Math.abs(i) === 3 || j !== 1;
                    put([x + i * 0.62, y + j * 0.62, z], {
                        s: [0.6, 0.6, 0.5],
                        c: edge ? BRASS : PALE,
                        e: edge ? 0 : 1.3,
                        m: Motion.Pulse,
                        p1: 0.05,
                        p2: n * 1.7 + i * 0.4
                    });
                }
            }
        }
    } else {
        // a cabinet of drawers, as deep as there is more to say
        const drawers = Math.min(6, Math.max(2, lines));
        for (let j = 0; j < drawers; j++) {
            for (let i = -3; i <= 3; i++) {
                put([x + i * 0.6, 2 + j * 0.9, z], { s: [0.58, 0.8, 1.6], c: BRASS });
            }
            put([x, 2 + j * 0.9, z - Math.sign(z) * 0.95], {
                s: [1.1, 0.2, 0.2],
                c: AMBER,
                e: 1.2,
                m: Motion.Blink,
                p1: 0.25 + j * 0.13
            });
        }
    }
    return voxels;
};

type Landmark = (x: number, z: number) => Voxel[];

const TEAL: Rgb = [0.2, 0.9, 0.85];
const ROSE: Rgb = [1, 0.34, 0.3];
const SKY: Rgb = [0.55, 0.78, 1];
const LIME: Rgb = [0.7, 1, 0.35];

/**
 * What stands at the back of each vault, so no two feel alike. Given out by how long ago
 * the job was, so adding a newer one never changes the older vaults.
 */
export const LANDMARKS: readonly { name: string; tint: Rgb; build: Landmark }[] = [
    {
        // a test rig: a trace running across its screen, probes standing either side
        name: 'test rig',
        tint: LIME,
        build: (x, z) => [
            ...box([x, 6, z], [13, 1, 1], 0.75, { c: BRASS }),
            ...box([x, 16.5, z], [13, 1, 1], 0.75, { c: BRASS }),
            ...Array.from({ length: 40 }, (_, i): Voxel => {
                const u = (i / 39) * 9 - 4.5;
                return {
                    p: [x + u, 11.5 + Math.sin(u * 2.1) * 3 * Math.cos(u * 0.5), z],
                    s: 0.4,
                    c: LIME,
                    e: 1.4,
                    m: Motion.Pulse,
                    p1: 0.25,
                    p2: i * 0.35
                };
            }),
            ...[-5.2, 5.2].flatMap((u) => [
                ...strut([x + u, 1, z], [x + u, 17, z], 0.55, { c: BRASS }),
                ...ball([x + u, 18, z], 0.9, 0.45, { c: LIME, e: 1.6, m: Motion.Blink, p1: 0.9 })
            ])
        ]
    },
    {
        // a wall of separate bricks, each its own small front end, plugged into one frame
        name: 'component wall',
        tint: SKY,
        build: (x, z) =>
            [0, 1, 2, 3].flatMap((column) =>
                [0, 1, 2, 3].flatMap((row) =>
                    box(
                        [x + (column - 1.5) * 2.9, 5 + row * 3.1, z + ((column + row) % 2) * 0.8],
                        [3, 3, 1],
                        0.8,
                        (column * 3 + row) % 4 === 0 ? { c: SKY, e: 0.9, m: Motion.Bob, p1: 0.35, p2: 0.8 + column * 0.2 } : { c: STONE }
                    )
                )
            )
    },
    {
        // one great block broken apart, its pieces drawn off as services of their own
        name: 'broken monolith',
        tint: ROSE,
        build: (x, z) => [
            ...box([x - 2.6, 1, z], [4, 17, 3], 0.9, { c: STONE }),
            ...box([x + 2.2, 1, z], [2, 9, 3], 0.9, { c: STONE }),
            ...strut([x - 0.6, 2, z - 1.6], [x - 0.9, 16, z - 1.6], 0.35, { c: ROSE, e: 1.5 }, true),
            ...(
                [
                    [3.4, 11, -0.8],
                    [5.6, 14, 0.6],
                    [2.4, 17, 0],
                    [5, 8.5, -1]
                ] as const
            ).flatMap(([u, y, w], i) => [
                ...box([x + u, y, z + w], [2, 2, 2], 0.8, {
                    c: ROSE,
                    e: 0.55,
                    m: Motion.Bob,
                    p1: 0.6,
                    p2: 0.7 + i * 0.25
                }),
                ...strut([x - 1, 9, z], [x + u, y + 0.8, z + w], 0.22, { c: ROSE, e: 0.8 }, true)
            ])
        ]
    },
    {
        // an ontology: things, and the named ties between them
        name: 'knowledge lattice',
        tint: TEAL,
        build: (x, z) => {
            const nodes: Vec3Tuple[] = [
                [x, 11.5, z],
                [x - 4.6, 15.5, z],
                [x + 4.4, 16, z + 0.8],
                [x - 5, 7.5, z + 0.5],
                [x + 4.8, 7, z],
                [x, 18.5, z],
                [x - 0.5, 4.5, z - 0.5]
            ];
            const ties = [
                [0, 1],
                [0, 2],
                [0, 3],
                [0, 4],
                [0, 5],
                [0, 6],
                [1, 5],
                [5, 2],
                [3, 6],
                [6, 4]
            ];
            return [
                ...nodes.flatMap((n, i) =>
                    ball(n, i === 0 ? 1.7 : 1, 0.45, {
                        c: TEAL,
                        e: i === 0 ? 1.5 : 0.9,
                        m: Motion.Bob,
                        p1: 0.25,
                        p2: 0.6 + i * 0.13
                    })
                ),
                ...ties.flatMap(([a, b]) => strut(nodes[a], nodes[b], 0.2, { c: TEAL, e: 0.7 }, true))
            ];
        }
    }
];

/** Which landmark job `i` of `count` (newest first) gets. */
export const landmarkFor = (i: number, count: number) => LANDMARKS[(count - 1 - i) % LANDMARKS.length];

/**
 * A vault: its pointed arch, side walls, its landmark, and one lit step at the landmark's
 * foot for every year served.
 */
export const vaultVoxels = (vault: Vault, years: number, landmark: (typeof LANDMARKS)[number], random: Random): Voxel[] => {
    const voxels: Voxel[] = [];
    const put = into(voxels);
    const { x, side } = vault;
    const { halfWidth, height } = HALL.arch;
    const mouth = side * HALL.mouth;
    const spring = height - halfWidth;

    // the arch, two blocks thick, with a seam of its landmark's colour round it
    for (let u = -halfWidth - 2; u <= halfWidth + 2; u++) {
        for (let y = 0; y <= height + 2; y++) {
            const over = Math.max(0, y - spring);
            const inner = halfWidth * Math.sqrt(Math.max(0, 1 - (over / (halfWidth + 1)) ** 2));
            const away = Math.abs(u);
            if (away > inner + 2.2 || (away < inner && y < height)) continue;
            put([x + u, y, mouth], away < inner + 0.9 ? { s: 0.55, c: landmark.tint, e: 0.45, m: Motion.Pulse, p1: 0.1, p2: y * 0.5 } : { c: STONE });
        }
    }
    // side walls running back to the hall's own
    for (let deep = 1; HALL.mouth + deep < HALL.wall; deep++) {
        for (let y = 0; y <= spring + 3; y++) {
            for (const u of [-halfWidth - 2, halfWidth + 2]) {
                put([x + u, y, side * (HALL.mouth + deep)], { c: random() < 0.5 ? STONE : DARK });
            }
        }
    }
    const back = side * (HALL.mouth + 11);
    for (let year = 0; year < years; year++) {
        const half = 7 - year;
        for (let u = -half; u <= half; u++) {
            put([x + u, year * 0.8 + 0.5, back - side * (3.2 - year * 0.5)], {
                s: [0.95, 0.6, 0.8],
                c: u % 2 === 0 ? landmark.tint : BRASS,
                e: u % 2 === 0 ? 0.5 : 0
            });
        }
    }
    voxels.push(...landmark.build(x, back));
    return voxels;
};

/** Everything that does not belong to one vault: floor, water, walls, vaulting, the core. */
export const hallVoxels = (vaults: readonly Vault[], random: Random): Voxel[] => {
    const voxels: Voxel[] = [];
    const put = into(voxels);
    const end = hallEnd(vaults);
    const { start, wall, height } = HALL;

    for (let x = start; x <= end; x++) {
        for (let z = -wall + 1; z < wall; z++) {
            if (Math.abs(z) <= 3) {
                // the record stream: pulses run from the oldest toward the way in
                put([x, -0.7 + Math.sin(x * 0.4 + z) * 0.08, z], {
                    c: WATER,
                    e: Math.abs(z) === 3 ? 0.7 : 0.18,
                    m: Motion.Pulse,
                    p1: 0.14,
                    p2: -x * 0.45 + z * 0.3
                });
            } else {
                const lane = Math.abs(z) === 4;
                put([x, (random() - 0.5) * 0.14, z], {
                    s: 0.97,
                    c: lane ? BRASS : random() < 0.12 ? DARK : STONE
                });
            }
        }
    }
    // walls of record blocks, shelf over shelf, with here and there one being read
    for (let x = start; x <= end; x += 2) {
        for (let y = 1; y <= height; y += 2) {
            for (const side of [-1, 1]) {
                const shelf = y % 8 === 7;
                const lit = !shelf && random() < 0.045;
                const jut = shelf ? 1 : random() < 0.14 ? 0.9 : 0;
                put([x, y, side * (wall + 1 - jut)], {
                    s: shelf ? [2, 0.7, 2] : 1.9,
                    c: lit ? AMBER : shelf ? BRASS : random() < 0.5 ? STONE : DARK,
                    ...(lit ? { e: 1, m: Motion.Blink, p1: 0.08 + random() * 0.5 } : {})
                });
            }
        }
    }
    // ribs vaulting overhead, and cables slung between the walls
    for (let x = start + 10; x <= end; x += 15) {
        for (let z = -wall; z <= wall; z++) {
            const y = height - 8 + (1 - (z / wall) ** 2) * 14;
            put([x, y, z], { s: [1.4, 1.3, 1], c: STONE });
            if (z % 10 === 0 && z !== 0) put([x, y - 1.1, z], { s: [0.7, 0.35, 0.7], c: AMBER, e: 1.3 });
        }
    }
    for (let i = 0; i < 18; i++) {
        const x = start + 20 + random() * (end - start - 24);
        const from: Vec3Tuple = [x, 24 + random() * 14, -wall + 1];
        const to: Vec3Tuple = [x + (random() - 0.5) * 26, 24 + random() * 14, wall - 1];
        polylinePoints(catenary(from, to, 4 + random() * 7, 50), 0.7).forEach((p, k) => put(p, k % 13 === 0 ? { s: 0.45, c: AMBER, e: 1.1 } : { s: 0.32, c: BRASS }));
    }
    // the core at the far end: a great sealed door with something awake behind it
    for (let y = 0; y <= height + 6; y++) {
        for (let z = -wall; z <= wall; z++) {
            const r = Math.hypot(z, y - 17);
            if (r < 5)
                put([end + 2, y, z], {
                    c: AMBER,
                    e: 1.1 - r * 0.12,
                    m: Motion.Pulse,
                    p1: 0.2,
                    p2: r * 0.9
                });
            else if (r < 17 && Math.abs((r % 4) - 2) < 0.7) put([end, y, z], { c: BRASS, m: Motion.Pulse, p1: 0.1, p2: r * 0.6 });
            else if ((y + z) % 2 === 0) put([end + 3, y, z], { s: 1.9, c: DARK });
        }
    }
    voxels.push(
        ...motes(500, random, {
            minRadius: 4,
            maxRadius: 90,
            minY: 0,
            maxY: height,
            size: [0.08, 0.2],
            color: () => AMBER,
            e: [0.4, 1.3],
            motion: () => ({ m: Motion.Fall, p1: 0.5 + random() * 1.1, p2: height })
        }).filter((v) => Math.abs(v.p[2]) < wall - 2)
    );
    return voxels;
};

/** Where everything stands in the hall. */
export const archiveLayout = (random: Random = Math.random, jobs: readonly Job[] = RESUME.experience): PlaceLayout & { vaults: Vault[] } => {
    const vaults = vaultPlaces();
    const end = hallEnd(vaults);
    const props: Prop[] = vaults.map((vault, i) => ({
        path: vault.path,
        ...placeOf(vault.path, vaults)!,
        // the flood has taken the deeper ones: real at the way in, corrupted, then grown at the core
        voxels: flooded(vaultVoxels(vault, tenure(jobs[i]?.period ?? ''), landmarkFor(i, vaults.length), random), HALL.start, end, random)
    }));
    for (const { path, node } of walk(ROOT, true)) {
        if (node.kind !== 'file') continue;
        const place = placeOf(path, vaults);
        if (place)
            props.push({
                path,
                ...place,
                voxels: made('real', fileVoxels(path, vaults, node.lines.length))
            });
    }
    return {
        root: ROOT,
        vaults,
        scenery: [
            ...flooded(hallVoxels(vaults, random), HALL.start, end, random),
            // roots through the oldest vaults, to the core
            ...roots([HALL.start + (end - HALL.start) * 0.72, 0, -HALL.wall + 3], [end - 6, 0, HALL.wall - 3], 7, HALL.height - 6, random)
        ],
        props,
        overview: { position: [-44, 15, 0], target: [28, 7, 0] },
        dirView: (prop) => {
            const side = Math.sign(prop.at[2]) as 1 | -1;
            return {
                position: [prop.at[0] - 17, 13.5, -side * 10],
                // aimed below the objects so they sit clear of the terminal
                target: [prop.at[0] + 0.5, 4, side * (HALL.mouth + 2)]
            };
        }
    };
};

export const createExperienceRealm = (
    scene: SceneContext,
    shaders: ShaderLibrary,
    voxels: VoxelFactory,
    random: Random = Math.random,
    onFight?: PlaceRealmProps['onFight'],
    make?: Make
) => {
    const layout = archiveLayout(random);
    // eslint-disable-next-line no-restricted-syntax -- a create/serve function or static create makes the instance it returns
    return new PlaceRealm({
        make,
        ...layout,
        onFight,
        scene,
        shaders,
        voxels,
        theme: EXPERIENCE_THEME,
        edge: [0.2, 0.12, 0.03],
        // a shaft of lamplight down onto each vault
        lamps: layout.vaults.map((v) => ({
            path: v.path,
            apex: [v.x, HALL.height - 6, v.side * 12],
            tip: [v.x, 0, v.side * (HALL.mouth + 3)],
            radius: 8
        })),
        lampTint: [1, 0.68, 0.28],
        // drones keep ahead of you, up in the vaulting
        patrol: { centre: [52, 0, 0], radius: 20, height: 25, floor: 0 },
        ceiling: HALL.height - 4
    });
};
