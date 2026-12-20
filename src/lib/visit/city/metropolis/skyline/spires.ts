/**
 * What the living lattice still grows (see docs/DESIGN.md, "One living lattice"): tendrils that
 * reach from each ward for its neighbours, and the endless country round the city: spires that
 * climb out of sight and masses adrift above nothing. The wards themselves are buildings
 * (`towns.ts`); the Watcher's eye hangs before the tower as a drawn object of its own
 * (`towerEye`).
 */
import { rng } from '#lib/core/data/rng';
import { CELL, eye, floating, snap, spire, tendril, type Cell, type TendrilDetail } from '#lib/engine/voxels/lattice/lattice';
import type { WardId } from '#lib/sims/topology';
import { neighbours, PLACES, placeOf } from '#lib/visit/city/metropolis/nav/plan';
import { fromSite, STREET_SITE } from '#lib/kit/atlas';

/** How many side branches each ward's tendrils throw out. The harbour, a quay, has none. */
const BRANCHES: Partial<Record<WardId, number>> = {
    edge: 2,
    tower: 2,
    'service-row': 2,
    'cache-market': 1,
    'ledger-quarter': 2,
    canals: 4,
    'derived-yards': 2,
    bridgehead: 2,
    'west-bank': 1
};

/** Where the Watcher's eye hangs on the tower: in front of its west face, looking out over the road. */
export const towerEye = () => {
    const [tx, , tz] = placeOf('tower').centre;
    return { x: tx - 40, y: 210, z: tz, radius: 22 };
};

/**
 * How the strands are built: the ward's own reaches are muscle (thick root, sinew, barbs, pits,
 * a hooked tip), their branches and the far country's strands lighter, so the cell count grows
 * where the eye rests and not where the fog takes it.
 */
const MAIN_DETAIL: TendrilDetail = { root: 2, sinew: 2, barbs: 7, pits: 4, hook: true };
const BRANCH_DETAIL: TendrilDetail = { barbs: 3, hook: true };
const WILD_DETAIL: TendrilDetail = { root: 1, barbs: 4, hook: true };

/** The share of the country's masses and strands that carry an eye, looking at the city. */
const WILD_EYES = 0.4;

/** Wards with ways of their own to grow. */
export const LATTICE_WARDS: readonly WardId[] = Object.keys(BRANCHES) as WardId[];

const seedOf = (ward: WardId, n: number) => {
    let h = n * 31;
    for (const ch of ward) h = (h * 33 + ch.charCodeAt(0)) % 1000;
    return h / 1000;
};

/** One ward's cells. */
const wardMemo = new Map<WardId, Cell[]>();
export const wardCells = (ward: WardId): Cell[] => {
    let cells = wardMemo.get(ward);
    if (!cells) wardMemo.set(ward, (cells = buildWardCells(ward)));
    return cells;
};

const buildWardCells = (ward: WardId): Cell[] => {
    const branches = BRANCHES[ward];
    if (branches === undefined) return [];
    const [cx, , cz] = placeOf(ward).centre;
    const out: Cell[] = [];
    // a tendril to each neighbour, with branches that wander off it
    neighbours(ward, false).forEach((other, i) => {
        const [ox, , oz] = placeOf(other).centre;
        const away = Math.hypot(ox - cx, oz - cz) || 1;
        const [ux, uz] = [(ox - cx) / away, (oz - cz) / away];
        const [px, pz] = [-uz, ux];
        const root: [number, number, number] = [cx + ux * 12, 84 + i * 14, cz + uz * 12];
        const tip: [number, number, number] = [cx + ux * 84, 70 + i * 10, cz + uz * 84];
        const seed = seedOf(ward, 20 + i);
        out.push(...tendril({ from: root, to: tip, sag: 16, thickness: 2, seed, detail: MAIN_DETAIL }));
        // an eye over the hooked tip, looking back at the ward
        out.push(
            ...eye({
                at: [tip[0] - ux * CELL * 2, tip[1] + CELL * 4, tip[2] - uz * CELL * 2],
                toward: [-ux, -uz]
            })
        );
        for (let b = 0; b < branches; b++) {
            const t = 0.35 + 0.2 * b;
            const side = b % 2 ? 1 : -1;
            const at: [number, number, number] = [
                root[0] + (tip[0] - root[0]) * t,
                root[1] + (tip[1] - root[1]) * t - 16 * Math.sin(t * Math.PI),
                root[2] + (tip[2] - root[2]) * t
            ];
            out.push(
                ...tendril({
                    from: at,
                    to: [at[0] + px * side * 30 + ux * 10, at[1] + 20 + b * 8, at[2] + pz * side * 30 + uz * 10],
                    sag: -8,
                    thickness: 1,
                    seed: seedOf(ward, 30 + i * 4 + b),
                    detail: BRANCH_DETAIL
                })
            );
        }
    });
    return out;
};

export const latticeCells = (): Cell[] => LATTICE_WARDS.flatMap(wardCells);

// ── the endless country round the city ───────────────────────────────────────

/** How far the country keeps from the street you land in, and the giants further still. */
const STREET_MARGIN = 90;
const GIANT_MARGIN = 260;

/** How far from the city's edge the wilderness stands, nearest to farthest. */
export const WILD = { near: 150, far: 1500 } as const;

/** The box the city fills. */
const CITY = (() => {
    const xs = PLACES.map((p) => p.centre[0]);
    const zs = PLACES.map((p) => p.centre[2]);
    return {
        x0: Math.min(...xs) - 120,
        x1: Math.max(...xs) + 120,
        z0: Math.min(...zs) - 120,
        z1: Math.max(...zs) + 120
    };
})();

/** How far a point is outside the city's box (0 inside). */
export const outsideCity = (x: number, z: number) => Math.hypot(Math.max(CITY.x0 - x, 0, x - CITY.x1), Math.max(CITY.z0 - z, 0, z - CITY.z1));

/**
 * The country all round, which has no edge: spires leaning every way, masses adrift at every
 * height, and tendrils strung between them, thicker the nearer the city. The fog takes it
 * long before it ends, so the city seems to stand in something that goes on for ever.
 */
export const wildCells = (seed = 7, count = 90, range: { near: number; far: number } = WILD): Cell[] => {
    const next = rng(seed);
    // eyes draw from their own stream, so they never move what else stands in the country
    const watch = rng(seed * 131 + 7);
    const out: Cell[] = [];
    const centreX = (CITY.x0 + CITY.x1) / 2;
    const centreZ = (CITY.z0 + CITY.z1) / 2;
    const stood: { x: number; z: number; y: number }[] = [];
    let tries = 0;
    while (stood.length < count && tries++ < count * 40) {
        const angle = next() * Math.PI * 2;
        // most stand near, so there is always something in the haze
        const far = range.near + (range.far - range.near) * next() ** 1.8;
        const x = centreX + Math.cos(angle) * (CITY.x1 - CITY.x0 + far) * 0.75 + (next() - 0.5) * 200;
        const z = centreZ + Math.sin(angle) * (CITY.z1 - CITY.z0 + far) * 0.75 + (next() - 0.5) * 200;
        if (outsideCity(x, z) < range.near) continue;
        // the street you land in is kept clear, leaning tops and all
        if (fromSite(STREET_SITE, x, z) < STREET_MARGIN) continue;
        if (stood.some((o) => Math.hypot(o.x - x, o.z - z) < 70)) continue;
        stood.push({ x, z, y: 0 });
        const kind = next();
        const seedN = next();
        if (kind < 0.62) {
            const height = 140 + next() * 220;
            const radius = 8 + next() * 20;
            out.push(
                ...spire({
                    x: snap(x),
                    z: snap(z),
                    y0: -6,
                    height,
                    radius,
                    lean: [(next() - 0.5) * 120, (next() - 0.5) * 120],
                    bend: next() * 16,
                    ribs: 3 + Math.floor(next() * 4),
                    bulges: next() < 0.5 ? { count: 2 + Math.floor(next() * 5), amount: 0.1 + next() * 0.15 } : undefined,
                    core: CELL * 3,
                    seed: seedN
                })
            );
        } else if (kind < 0.85) {
            const y = 50 + next() * 230;
            stood[stood.length - 1].y = y;
            const radius = 9 + next() * 18;
            out.push(...floating({ x: snap(x), y, z: snap(z), radius, seed: seedN }));
            // some watch the city from their rim
            if (watch() < WILD_EYES) {
                const [dx, dz] = [centreX - x, centreZ - z];
                const d = Math.hypot(dx, dz) || 1;
                out.push(
                    ...eye({
                        at: [x + (dx / d) * radius * 0.7, y + radius * 0.1, z + (dz / d) * radius * 0.7],
                        toward: [dx, dz]
                    })
                );
            }
        } else {
            // a strand hanging between here and wherever the haze takes it
            const angle2 = next() * Math.PI * 2;
            const reach = 60 + next() * 140;
            const [fromY, toY] = [60 + next() * 120, 40 + next() * 160];
            const end: [number, number] = [x + Math.cos(angle2) * reach, z + Math.sin(angle2) * reach];
            if (watch() < WILD_EYES)
                out.push(
                    ...eye({
                        at: [end[0], toY + CELL * 4, end[1]],
                        toward: [centreX - end[0], centreZ - end[1]]
                    })
                );
            out.push(
                ...tendril({
                    from: [x, fromY, z],
                    to: [end[0], toY, end[1]],
                    sag: 10 + next() * 40,
                    thickness: 2,
                    seed: seedN,
                    detail: WILD_DETAIL
                })
            );
        }
    }
    return out;
};

/** Things in the near haze, close round the city: the city is not alone. */
const NEAR = { near: 40, far: 260 } as const;
export const nearCells = (): Cell[] => wildCells(23, 70, NEAR);

/** Where the giants stand, from the city's edge. */
export const COLOSSI = { near: 70, far: 700, ceiling: 1100 } as const;

/**
 * Structures so large the visitor is a speck at their foot: broad woven towers that climb
 * past any sight, with masses adrift at their middle height. Their tops are never seen.
 */
export const colossiCells = (seed = 31, count = 9): Cell[] => {
    const next = rng(seed);
    const out: Cell[] = [];
    const centreX = (CITY.x0 + CITY.x1) / 2;
    const centreZ = (CITY.z0 + CITY.z1) / 2;
    const stood: { x: number; z: number }[] = [];
    for (let i = 0; stood.length < count && i < count * 60; i++) {
        // spread round the compass: each takes its own slice of the circle
        const angle = ((stood.length + next() * 0.7) / count) * Math.PI * 2;
        const far = COLOSSI.near + (COLOSSI.far - COLOSSI.near) * next() ** 1.4;
        const x = centreX + Math.cos(angle) * (CITY.x1 - CITY.x0 + far) * 0.75;
        const z = centreZ + Math.sin(angle) * (CITY.z1 - CITY.z0 + far) * 0.75;
        if (outsideCity(x, z) < COLOSSI.near) continue;
        if (fromSite(STREET_SITE, x, z) < GIANT_MARGIN) continue;
        if (stood.some((o) => Math.hypot(o.x - x, o.z - z) < 160)) continue;
        stood.push({ x, z });
        const seedN = next();
        const radius = 44 + next() * 36;
        out.push(
            ...spire({
                x: snap(x),
                z: snap(z),
                y0: -6,
                height: 700 + next() * 420,
                radius,
                lean: [(next() - 0.5) * 220, (next() - 0.5) * 220],
                bend: 8 + next() * 20,
                ribs: 5 + Math.floor(next() * 4),
                bulges: { count: 3 + Math.floor(next() * 5), amount: 0.12 + next() * 0.12 },
                core: CELL * 4,
                seed: seedN
            })
        );
        for (let f = 0; f < 2; f++) {
            const a = next() * Math.PI * 2;
            const d = radius + 30 + next() * 60;
            out.push(
                ...floating({
                    x: snap(x + Math.cos(a) * d),
                    y: 150 + next() * 450,
                    z: snap(z + Math.sin(a) * d),
                    radius: 22 + next() * 22,
                    seed: next()
                })
            );
        }
    }
    return out;
};

/**
 * The ceiling: not a layer of blocks but great masses adrift high above, thin hollow shells
 * that the fog half takes. They are what the spires climb into, and they never close over:
 * you see between them to more haze.
 */
export const cloudCells = (seed = 53, count = 20): Cell[] => {
    const next = rng(seed);
    const out: Cell[] = [];
    const centreX = (CITY.x0 + CITY.x1) / 2;
    const centreZ = (CITY.z0 + CITY.z1) / 2;
    for (let i = 0; i < count; i++) {
        const angle = ((i + next() * 0.8) / count) * Math.PI * 2;
        const far = 60 + next() ** 1.3 * 900;
        out.push(
            ...floating({
                x: snap(centreX + Math.cos(angle) * far),
                y: 300 + next() * 240,
                z: snap(centreZ + Math.sin(angle) * far),
                radius: 28 + next() * 30,
                seed: next()
            })
        );
    }
    return out;
};
