import { describe, expect, it } from 'vitest';
import { framed, inFrame, level, lensFor } from '#lib/engine/cameras/head';
import { Material } from '#lib/engine/voxels/town';
import { COARSE, STOREY, type Building } from '#lib/engine/voxels/facade';
import type { WardId } from '#lib/sims/topology';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { CANAL, CANAL_BUILDINGS, CANAL_STAND, channelCorners } from './canal-town';
import { BRIDGE, BRIDGE_BUILDINGS, BRIDGE_STAND, pylonCorners } from './bridge-town';
import { EDGE, EDGE_BUILDINGS, EDGE_STAND } from './edge-town';
import { LEDGER, LEDGER_BUILDINGS, LEDGER_STAND } from './ledger-town';
import { MARKET, MARKET_BUILDINGS, MARKET_STAND } from './market-town';
import { blocked, EYE_HEIGHT, landmark, plazaOf } from '#lib/visit/city/metropolis/nav/nav';
import { BUILDINGS, HEIGHTS, PLACES, placeOf, STREETS } from '#lib/visit/city/metropolis/nav/plan';
import { streetCells } from './streets';
import { towerEye } from '#lib/visit/city/metropolis/skyline/spires';
import { SERVICE, SERVICE_BUILDINGS, SERVICE_STAND } from './service-town';
import { TOWER, TOWER_BUILDINGS, TOWER_STAND } from './tower-town';
import { WEST_BANK, WEST_BUILDINGS, WEST_STAND } from './west-town';
import { stackCorners, YARD, YARD_BUILDINGS, YARD_STAND } from './yard-town';
import { wardCells } from '#lib/visit/city/metropolis/skyline/spires';
import { isTown, lanternsOf, TOWNS, townCubes, townPoints } from './towns';
import { wardGrid } from './ward-kit';
import { integration } from '#lib/_test/integration';

/** Points along a line, a unit or so apart. */
const along = (a: readonly number[], b: readonly number[]) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])));
    return Array.from({ length: n + 1 }, (_, k) => [0, 1, 2].map((i) => a[i] + ((b[i] - a[i]) * k) / n));
};

/** The upright phone and the wide desktop the views are judged at. */
const SCREENS = [
    ['1600x900', 1600 / 900],
    ['390x780', 390 / 780]
] as const;

/** The eight corners of each bay of a ward: what its stand exists to show. */
const bayCorners = (ward: WardId): Vec3Tuple[] =>
    BUILDINGS.filter((b) => b.ward === ward).flatMap((b) =>
        [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z): Vec3Tuple => [b.at[0] + (x * b.size) / 2, b.at[1] + (y * b.size) / 2, b.at[2] + (z * b.size) / 2])))
    );

describe('what each stand is for', () => {
    it.each(['edge', 'cache-market', 'tower'] as const)('shows every bay of %s whole, on a wide screen and an upright one', (ward) => {
        const at = landmark(`plaza:${ward}`);
        const eye: Vec3Tuple = [at.at[0], at.at[1] + EYE_HEIGHT, at.at[2]];
        for (const [name, aspect] of SCREENS) {
            const fov = lensFor(aspect);
            expect(inFrame(framed(level(eye, at.look), fov), fov, aspect, bayCorners(ward)), name).toBe(true);
        }
    });
});

describe('the Yards and Bridgehead stands', () => {
    it('hold their subject in frame, wide and upright: the near stacks; the north pylon', () => {
        const subjects = {
            'derived-yards': stackCorners(),
            bridgehead: pylonCorners()
        };
        for (const [ward, points] of Object.entries(subjects)) {
            const at = landmark(`plaza:${ward}`);
            const eye: Vec3Tuple = [at.at[0], at.at[1] + EYE_HEIGHT, at.at[2]];
            for (const [name, aspect] of SCREENS) {
                const fov = lensFor(aspect);
                expect(inFrame(framed(level(eye, at.look), fov), fov, aspect, points), `${ward} ${name}`).toBe(true);
            }
        }
    });
});

describe('the Canals stand', () => {
    it('faces the channels: both mouths and what crosses them are in frame, wide and upright', () => {
        const at = landmark('plaza:canals');
        expect(at.at).toEqual(CANAL_STAND);
        const eye: Vec3Tuple = [at.at[0], at.at[1] + EYE_HEIGHT, at.at[2]];
        // looking the way the channels lie (toward -z), not at the pumping house behind
        expect(at.look[2]).toBeLessThan(at.at[2]);
        for (const [name, aspect] of SCREENS) {
            const fov = lensFor(aspect);
            expect(inFrame(framed(level(eye, at.look), fov), fov, aspect, channelCorners()), name).toBe(true);
        }
    });
});

describe('every ward in the street’s voxel look', () => {
    it('is drawn by turning its own grid into the world, never mirroring it, and packed with its data', () => {
        for (const town of TOWNS) {
            const { x, z } = town.frame;
            // x × up = z, as for the world's own axes: a turn keeps it so
            const cross = [-x[2], 0, x[0]];
            expect(
                cross.map((v) => v + 0),
                town.ward
            ).toEqual(z.map((v) => v + 0));
            const { count, matrices } = townCubes(town);
            expect(count, town.ward).toBe(townPoints(town).length);
            expect(matrices.length).toBe(count * 16);
            // one mesh each, on a budget
            expect(count, town.ward).toBeLessThan(150_000);
        }
    });

    integration('is every ward, keeping the tendrils to its neighbours; its stand is clear', () => {
        for (const place of PLACES) expect(isTown(place.id), place.id).toBe(true);
        expect(wardCells('edge').length).toBeGreaterThan(0);
        expect(wardCells('edge').every((c) => c.kind === 2 || c.kind === 16 /* Tendril, Eye */)).toBe(true);
        for (const town of TOWNS) {
            const at = plazaOf(town.ward);
            const points = townPoints(town);
            // the tendrils (barbs, hooks and all) hang high over the streets, never down to walk into,
            // and a ward's strands stay inside a cell budget
            const strands = wardCells(town.ward);
            expect(Math.min(...strands.map((c) => c.at[1]), Infinity), town.ward).toBeGreaterThan(40);
            expect(strands.length, town.ward).toBeLessThan(30_000);
            const crowded = points.some((p) => Math.hypot(p[0] - at[0], p[2] - at[2]) < 4.5 && p[1] > at[1] + 0.8 && p[1] < at[1] + 8);
            expect(crowded, town.ward).toBe(false);
            // and it is not shut in a building: open to the sky over the head
            const roofed = points.some((p) => Math.hypot(p[0] - at[0], p[2] - at[2]) < 2 && p[1] > at[1] + 8);
            expect(roofed, town.ward).toBe(false);
            // and what it looks at from there is not hidden by any of it
            const look = landmark(`plaza:${town.ward}`).look;
            const sight = along([at[0], at[1] + 6.4, at[2]], look).slice(4, 60);
            for (const p of sight)
                expect(
                    points.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1.5),
                    town.ward
                ).toBe(false);
        }
    });
});

type Spec = {
    ward: WardId;
    /** The one the bays hang on first, then any slab, then the row. */
    buildings: readonly Building[];
    /** How many of them stand before the row. */
    halls: number;
    front: number;
    stand: readonly number[];
    /** The section whose door hangs here, if one does. */
    door?: string;
    /** How many bays, and how near the ward's old height its roof comes. */
    bays: number;
    tall: number;
    /** Not one great building among lower lit ones: it has checks of its own. */
    own?: boolean;
};

const SPECS: Spec[] = [
    {
        ward: 'edge',
        buildings: EDGE_BUILDINGS,
        halls: 1,
        front: EDGE.front,
        stand: EDGE_STAND,
        door: 'about',
        bays: 6,
        tall: 0.8
    },
    {
        ward: 'service-row',
        buildings: SERVICE_BUILDINGS,
        halls: 2,
        front: SERVICE.front,
        stand: SERVICE_STAND,
        door: 'skills',
        bays: 6,
        tall: 0.8
    },
    {
        ward: 'cache-market',
        buildings: MARKET_BUILDINGS,
        halls: 2,
        front: MARKET.front,
        stand: MARKET_STAND,
        bays: 3,
        tall: 0.6
    },
    {
        ward: 'ledger-quarter',
        buildings: LEDGER_BUILDINGS,
        halls: 1,
        front: LEDGER.front,
        stand: LEDGER_STAND,
        door: 'experience',
        bays: 9,
        tall: 0.8
    },
    {
        ward: 'canals',
        buildings: CANAL_BUILDINGS,
        halls: 1,
        front: CANAL.front,
        stand: CANAL_STAND,
        bays: 6,
        tall: 0.6
    },
    {
        ward: 'derived-yards',
        buildings: YARD_BUILDINGS,
        halls: 1,
        front: YARD.front,
        stand: YARD_STAND,
        door: 'projects',
        bays: 9,
        tall: 0.6
    },
    {
        ward: 'bridgehead',
        buildings: BRIDGE_BUILDINGS,
        halls: 1,
        front: BRIDGE.front,
        stand: BRIDGE_STAND,
        door: 'contact',
        bays: 3,
        tall: 0.6
    },
    {
        ward: 'tower',
        buildings: TOWER_BUILDINGS,
        halls: TOWER.tiers.length,
        front: TOWER.front,
        stand: TOWER_STAND,
        bays: 3,
        tall: 0.95,
        own: true
    },
    {
        ward: 'west-bank',
        buildings: WEST_BUILDINGS,
        halls: 1,
        front: WEST_BANK.front,
        stand: WEST_STAND,
        bays: 1,
        tall: 0.6,
        own: true
    }
];

describe.each(SPECS)('$ward', ({ ward, buildings, halls, front, stand, door, bays, tall, own }) => {
    const town = TOWNS.find((t) => t.ward === ward)!;
    const blocks = town.blocks();
    const { on } = wardGrid(ward);
    const mine = BUILDINGS.filter((b) => b.ward === ward);

    it('hangs its machines’ bays on a front, on brackets, none of them hidden', () => {
        expect(mine.length).toBe(bays);
        for (const bay of mine) {
            const [u, s] = on(bay.at[0], bay.at[2]);
            const half = bay.size / 2;
            // nothing of the town in the bay's own box, but the brackets' last cube at its back
            const inside = blocks.filter((b) => b.at[0] > u - half && b.at[0] < u + half - 1 && Math.abs(b.at[2] - s) < half && Math.abs(b.at[1] - bay.at[1]) < half);
            expect(inside).toEqual([]);
            // and steel from its back to the front
            const arms = blocks.filter(
                (b) => b.material === Material.Metal && b.at[0] > u + half - 1 && b.at[0] < front && Math.abs(b.at[2] - s) < half && Math.abs(b.at[1] - bay.at[1]) < half
            );
            expect(arms.length).toBeGreaterThan(8);
        }
    });

    it('is stood before, out on its deck, with the bays in front of you, not over your head', () => {
        expect(plazaOf(ward)).toEqual(stand);
        const west = Math.min(...mine.map((b) => b.at[0] - b.size / 2));
        // Bridgehead's stand looks across at its pylon from the south, north of the bays' house
        if (ward !== 'bridgehead') expect(stand[0]).toBeLessThan(west);
        for (const bay of mine) expect(Math.abs(bay.at[2] - stand[2])).toBeGreaterThan(bay.size);
    });

    // only registered where they apply, so nothing is ever reported skipped
    if (ward !== 'west-bank')
        it('is solid to the walking map; its deck is walked on', () => {
            expect(blocked(town.frame.at([front + 0.4, 30, 5]), 1)).toBe(true);
            expect(blocked([stand[0], stand[1] + 1.5, stand[2]], 1)).toBe(false);
        });

    if (door)
        it('lets its door be seen whole from where you wait for it', () => {
            const at = landmark(`door:${door}`);
            const points = townPoints(town);
            for (const p of along([at.at[0], at.at[1] + 6.4, at.at[2]], at.look).slice(0, -12))
                expect(points.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1.5)).toBe(false);
        });

    if (!own)
        it('is one great building among lower ones, lived in, and well under the city’s own tower', () => {
            const [great] = buildings;
            const row = buildings.slice(halls);
            expect(row.length).toBeGreaterThan(2);
            for (const b of buildings.slice(1)) expect(b.storeys).toBeLessThan(great.storeys);
            row.forEach((b, i) => i && expect(b.storeys).not.toBe(row[i - 1].storeys));
            const top = Math.max(...blocks.map((b) => b.at[1]));
            expect(top).toBeGreaterThan(HEIGHTS[ward] * tall);
            expect(top).toBeLessThan(HEIGHTS.tower * 0.5);
            for (const m of [Material.Warm, Material.Cool, Material.Neon, Material.Lantern, Material.Roof]) expect(blocks.some((b) => b.material === m)).toBe(true);
        });
});

describe.each([
    ['service-row', SERVICE],
    ['cache-market', MARKET]
] as const)('%s’s footbridge', (ward, m) => {
    it('crosses the gap between the slab and the great building', () => {
        const gap = TOWNS.find((t) => t.ward === ward)!
            .blocks()
            .filter((b) => b.material === Material.Metal && b.at[2] > m.slab.s1 && b.at[2] < m.stack.s0 && b.at[0] > m.front + 12);
        expect(gap.length).toBeGreaterThan(20);
    });
});

describe('the archive', () => {
    it('is laid course on course: a ledge stands out from its front, again and again', () => {
        const blocks = TOWNS.find((t) => t.ward === 'ledger-quarter')!.blocks();
        const ledges = new Set(
            blocks
                .filter((b) => b.material === Material.Stone && b.at[0] < LEDGER.front - 1 && b.at[0] > LEDGER.front - 2 && b.at[2] > LEDGER.stack.s0 && b.at[2] < LEDGER.stack.s1)
                .map((b) => b.at[1])
        );
        expect(ledges.size).toBeGreaterThan(6);
    });
});

describe('the wharves', () => {
    it('have open water between them, each channel crossed by a footbridge', () => {
        const blocks = TOWNS.find((t) => t.ward === 'canals')!.blocks();
        for (let i = 1; i < CANAL.wharves.length; i++) {
            const [lo, hi] = [CANAL.wharves[i].s1 + 4, CANAL.wharves[i - 1].s0 - 1];
            const across = blocks.filter((b) => b.at[2] > lo && b.at[2] < hi);
            expect(across.filter((b) => b.at[1] < CANAL.floor)).toEqual([]);
            expect(across.filter((b) => b.material === Material.Metal).length).toBeGreaterThan(20);
        }
    });
});

describe('the containers and cranes of the Yards', () => {
    const blocks = TOWNS.find((t) => t.ward === 'derived-yards')!.blocks();

    it('stand in their own yard, beside the works', () => {
        const yard = blocks.filter((b) => b.at[2] < YARD.yard.s1 && b.at[1] > YARD.floor);
        expect(yard.filter((b) => b.material === Material.Trim).length).toBeGreaterThan(200);
    });

    it('are worked by cranes that reach high over them', () => {
        for (const [u, s] of YARD.cranes) expect(blocks.some((b) => b.at[1] > YARD.floor + 40 && b.at[0] < u - 20 && Math.abs(b.at[2] - s) < 3)).toBe(true);
    });
});

describe('the pylons of Bridgehead', () => {
    const town = TOWNS.find((t) => t.ward === 'bridgehead')!;
    const points = townPoints(town);

    it('stand either side of the bridge and over its head', () => {
        const [cx, , cz] = placeOf('bridgehead').centre;
        const high = points.filter((p) => p[0] > cx + 40 && p[1] > 110);
        expect(high.some((p) => p[2] < cz - 10)).toBe(true);
        expect(high.some((p) => p[2] > cz + 10)).toBe(true);
        expect(high.some((p) => Math.abs(p[2] - cz) < 2)).toBe(true);
    });

    it('never cross the bridge, which stays the live street so that a cut shows', () => {
        const bridge = STREETS.find((s) => s.kind === 'bridge')!;
        const [cx] = placeOf('bridgehead').centre;
        const near = points.filter((p) => p[0] > cx + 25 && p[1] > 90);
        for (const c of streetCells(bridge)) expect(near.some((p) => Math.hypot(p[0] - c.at[0], p[1] - c.at[1], p[2] - c.at[2]) < 2)).toBe(false);
    });
});

describe('the tower', () => {
    const town = TOWNS.find((t) => t.ward === 'tower')!;

    it('steps back as it climbs, and is dressed finely only at its foot', () => {
        const sets = TOWER.tiers.map((t) => [t.back, t.half]);
        sets.slice(1).forEach(([back, half], i) => {
            expect(back).toBeGreaterThanOrEqual(sets[i][0]);
            expect(half).toBeLessThanOrEqual(sets[i][1]);
        });
        const foot = TOWER.floor + TOWER.tiers[0].storeys * STOREY + 4;
        // (the antenna's tip and the brackets aside, nothing fine stands higher)
        const fine = town.blocks().filter((b) => b.size < COARSE && b.at[1] > foot && b.at[2] > -TOWER.tiers[0].half);
        expect(fine).toEqual([]);
    });

    it('has a summit that looks out over the city, with none of its own stone in the view', () => {
        const top = landmark('summit:tower');
        const stone = townPoints(town);
        for (const [name, aspect] of SCREENS) {
            const fov = lensFor(aspect);
            const pose = framed(level(top.at, top.look), fov);
            expect(
                stone.filter((p) => inFrame(pose, fov, aspect, [p])),
                name
            ).toEqual([]);
        }
        // high, and looking down on the city well under it
        expect(top.at[1]).toBeGreaterThan(top.look[1] + 100);
    });

    it('stands back behind the eye', () => {
        const eye = towerEye();
        expect(townPoints(town).some((p) => Math.hypot(p[0] - eye.x, p[1] - eye.y, p[2] - eye.z) < eye.radius)).toBe(false);
    });
});

describe('the West Region', () => {
    const blocks = TOWNS.find((t) => t.ward === 'west-bank')!.blocks();

    it('is quieter than the rest: coarse but for its bay’s brackets, and no neon', () => {
        expect(blocks.filter((b) => b.size < COARSE && b.material !== Material.Metal)).toEqual([]);
        expect(blocks.some((b) => b.material === Material.Neon && b.at[1] < 120)).toBe(false);
        expect(blocks.some((b) => b.material === Material.Warm)).toBe(true);
    });
});

describe('a bay grows out of its wall', () => {
    const wards = TOWNS.filter((t) => t.ward !== 'west-bank' && BUILDINGS.some((b) => b.ward === t.ward));

    it.each(wards.map((t) => t.ward))('%s: each bay is fixed by a cindering burn in the wall, a scar to the bay, and cinders below', (ward) => {
        const town = TOWNS.find((t) => t.ward === ward)!;
        const blocks = town.blocks();
        const { on } = wardGrid(ward);
        for (const bay of BUILDINGS.filter((b) => b.ward === ward)) {
            const [u, s] = on(bay.at[0], bay.at[2]);
            const near = (b: { at: readonly number[] }, reach: number) => Math.abs(b.at[2] - s) <= reach && Math.abs(b.at[1] - bay.at[1]) <= reach;
            const reach = bay.size / 2 + 4;
            const breach = blocks.filter((b) => b.material === Material.Cinder && near(b, reach) && b.at[0] > u + bay.size / 2 + 3);
            const roots = blocks.filter((b) => b.material === Material.Cinder && near(b, bay.size / 2) && b.at[0] > u + bay.size / 2 && b.at[0] < u + bay.size / 2 + 6);
            expect(breach.length, 'burn').toBeGreaterThan(20);
            expect(roots.length, 'scar').toBeGreaterThan(20);
            // the burn is on the wall, behind the bay, never in front of it
            // and it never moves: a cinder is no tentacle
            expect(blocks.some((b) => b.material === Material.Tendril && near(b, reach))).toBe(false);
            expect(Math.min(...breach.map((b) => b.at[0]))).toBeGreaterThan(u + bay.size / 2);
        }
    });
});

describe('the lanterns that light the city', () => {
    it('hang in the wards, each at a point of the world, for the street to be lit by', () => {
        const lanterns = TOWNS.flatMap(lanternsOf);
        expect(lanterns.length).toBeGreaterThan(20);
        for (const at of lanterns) expect(at.every(Number.isFinite)).toBe(true);
    });
});
