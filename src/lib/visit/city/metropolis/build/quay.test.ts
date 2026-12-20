import { describe, expect, it } from 'vitest';
import { Material } from '#lib/engine/voxels/town';
import { CAUSEWAY, HARBOUR } from '#lib/visit/later';
import { landmark, LINKS } from '#lib/visit/city/metropolis/nav/nav';
import { onQuay, QUAY, QUAY_FRAME, quayBlocks, quayCubes, ROWS } from './quay';
import { integration } from '#lib/_test/integration';

const blocks = quayBlocks();
const world = blocks.map((b) => QUAY_FRAME.at(b.at));

/** Points along a line, a unit or so apart. */
const along = (points: readonly (readonly number[])[]) =>
    points.slice(1).flatMap((b, i) => {
        const a = points[i];
        const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2])));
        return Array.from({ length: n + 1 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n]);
    });

/** Whether any cube of the quay is within `reach` of a body standing at `p` (feet to head). */
const crowds = (p: readonly number[], reach: number) => world.some(([x, y, z]) => Math.hypot(x - p[0], z - p[2]) < reach && y > p[1] + 0.8 && y < p[1] + 8);

describe('the harbour, a quay in the street’s voxel look', () => {
    it('is warehouses and offices of the street’s kit either side of the way, low, no two neighbours alike', () => {
        expect(ROWS.filter((b) => b.side > 0).length).toBeGreaterThan(3);
        expect(ROWS.filter((b) => b.side < 0).length).toBeGreaterThan(3);
        for (const b of ROWS) {
            expect(b.storeys).toBeGreaterThanOrEqual(2);
            expect(b.storeys).toBeLessThanOrEqual(5);
        }
        for (const side of [1, -1]) ROWS.filter((b) => b.side === side).forEach((b, i, row) => i && expect(b.storeys).not.toBe(row[i - 1].storeys));
        // lived in: windows lit warm and cool, neon, lanterns; a crane and containers
        const has = (m: number) => blocks.some((b) => b.material === m);
        for (const m of [Material.Warm, Material.Cool, Material.Lantern, Material.Awning, Material.Metal, Material.Roof]) expect(has(m)).toBe(true);
        // well under the tower: the quay is only a quay
        expect(Math.max(...world.map((p) => p[1]))).toBeLessThan(80);
    });

    integration('keeps the way in clear: the causeway’s end, the stand, and the walk on to the Edge', () => {
        const plaza = landmark('plaza:harbour').at;
        expect(crowds(plaza, 8)).toBe(false);
        // and looking down it from there, to the Edge, nothing of it in the way
        const look = landmark('plaza:harbour').look;
        const sight = along([plaza, look]).filter((p) => onQuay(p[0], p[2])[1] < QUAY.s1 + 4);
        for (const p of sight) expect(world.some(([x, y, z]) => Math.hypot(x - p[0], y - p[1] - 6.4, z - p[2]) < 1.5)).toBe(false);
        const onTheQuay = (p: readonly number[]) => Math.abs(onQuay(p[0], p[2])[1] - (QUAY.s0 + QUAY.s1) / 2) < 70;
        const causeway = Array.from({ length: Math.ceil(CAUSEWAY.length) }, (_, s) => CAUSEWAY.pointOn(s).at).filter(onTheQuay);
        expect(causeway.length).toBeGreaterThan(10);
        for (const p of causeway) expect(crowds(p, 4)).toBe(false);
        const walk = LINKS().find((l) => l.from === 'plaza:harbour' && l.to === 'plaza:edge')!;
        const legs = along(walk.legs.flatMap((l) => l.points)).filter(onTheQuay);
        expect(legs.length).toBeGreaterThan(10);
        for (const p of legs) expect(crowds(p, 4)).toBe(false);
        expect(HARBOUR[1]).toBe(QUAY.floor);
    });

    it('is carried into the world by a turn, not a mirror, and packed with its data', () => {
        const [x, z] = [QUAY_FRAME.x, QUAY_FRAME.z];
        // x × up = z, as for the world's own axes ((1,0,0) × up = (0,0,1)): a turn keeps it so
        const up = [0, 1, 0];
        const cross = [x[1] * up[2] - x[2] * up[1], x[2] * up[0] - x[0] * up[2], x[0] * up[1] - x[1] * up[0]];
        expect(cross.map((v) => v + 0)).toEqual(z.map((v) => v + 0));
        const { count, matrices } = quayCubes();
        expect(count).toBe(blocks.length);
        expect(matrices[11]).toBe(blocks[0].material);
        // one mesh, but a budget
        expect(count).toBeLessThan(150_000);
    });
});
