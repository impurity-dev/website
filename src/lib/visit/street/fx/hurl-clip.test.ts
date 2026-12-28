import { describe, expect, it } from 'vitest';
import { integration } from '#lib/_test/integration';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { Material } from '#lib/engine/voxels/town';
import { inWay } from '#lib/visit/street/town/clearance';
import { STREET_FRAME, streetBlocks } from '#lib/visit/street/street';
import { CHASE_WAYS } from '#lib/visit/street/ways/street-chase';
import { boltAt, FIRST_HURL, FLIER_SEEN, THROWN_SEEN, hurlAt, hurlPath, hurlsOf, ROAD_WAYS } from '#lib/visit/street/ways/hurl';

/** What a thrown thing cannot pass through: the city's walls, roofs and what hangs off them. */
const SOLID = new Set<number>([Material.Concrete, Material.Stone, Material.Metal, Material.Trim, Material.Awning, Material.Roof]);
const CELL = 0.75;
const cell = (v: number) => Math.floor(v / CELL);

/** The street's grid cells with something solid in them (`[u, y, s]`, each cube centred on its place). */
const solidCells = () => {
    const cells = new Set<string>();
    for (const block of streetBlocks()) {
        if (!SOLID.has(block.material)) continue;
        const [u, y, s] = block.at;
        const half = Math.max(0, Math.round(block.size / CELL) - 1) / 2;
        for (let i = -half; i <= half; i++)
            for (let j = -half; j <= half; j++) for (let k = -half; k <= half; k++) cells.add(`${cell(u + i * CELL)},${cell(y + j * CELL)},${cell(s + k * CELL)}`);
    }
    return cells;
};

/** A point of the world, on the street's own grid. */
const onGrid = ([x, y, z]: Vec3Tuple): Vec3Tuple => {
    const o = STREET_FRAME.at([0, 0, 0]);
    const [eu, es] = [STREET_FRAME.at([1, 0, 0]), STREET_FRAME.at([0, 0, 1])].map((e) => e.map((v, i) => v - o[i]));
    const d = [x - o[0], z - o[2]];
    return [(d[0] * eu[0] + d[1] * eu[2]) / (eu[0] ** 2 + eu[2] ** 2), y, (d[0] * es[0] + d[1] * es[2]) / (es[0] ** 2 + es[2] ** 2)];
};

/** Every thing thrown, where, and the points it passes through: told, thrown, to you and on past. */
const flights = () =>
    [{ way: undefined, hurl: FIRST_HURL }, ...CHASE_WAYS.flatMap((way) => hurlsOf(way).map((hurl) => ({ way, hurl })))].map(({ way, hurl }) => {
        const path = hurlPath(way, hurl);
        const reach = hurl.tell + hurl.window;
        const times = Array.from({ length: 41 }, (_, i) => (reach * (hurl.kind === 'drone' ? FLIER_SEEN : THROWN_SEEN) * i) / 40);
        // (and a flier's bolt)
        return {
            way,
            hurl,
            points: [
                ...times.map((t) => hurlAt(path, hurl, t)),
                ...times.flatMap((t) => {
                    const bolt = boltAt(path, hurl, t);
                    return bolt ? [bolt] : [];
                })
            ]
        };
    });

describe('things thrown at you', () => {
    integration('never fly through a building, on any way of any leg', () => {
        const cells = solidCells();
        // (the room a walker is kept is clear by its rule: only what is outside it can be a wall)
        const inside = (p: Vec3Tuple) => {
            const [u, y, s] = onGrid(p);
            return !inWay(u, y, s) && cells.has(`${cell(u)},${cell(y)},${cell(s)}`);
        };
        const clipped = flights().filter(({ points }) => points.some(inside));
        expect(clipped.map(({ way, hurl }) => `${way ?? 'first'}:${hurl.id}:${hurl.kind}`)).toEqual([]);
    });

    it('has flights to check', () => {
        expect(flights().length).toBeGreaterThan(ROAD_WAYS.length);
    });
});
