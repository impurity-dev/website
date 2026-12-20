import { LENGTH, WIDER } from '#lib/visit/street/layout';
import { describe, expect, it } from 'vitest';
import { Material } from '#lib/engine/voxels/town';
import { CLIMB_FOOT, RUNS } from '#lib/visit/street/ways/street-chase';
import { ARCHES, inPassage, PASSAGES, QUARTER, SHOTENGAI } from './quarter';
import { EYES } from '#lib/visit/street/buildings/stands';
import { BUILDINGS, FLOOR, HALF, RAIL, STREET_FEET, streetBlocks } from '#lib/visit/street/street';
import { integration } from '#lib/_test/integration';

const blocks = streetBlocks();
const key = (u: number, y: number, s: number) => `${Math.floor(u / 1.5)},${Math.floor(y / 1.5)},${Math.floor(s / 1.5)}`;
const filled = new Set<string>();
for (const b of blocks) {
    if (b.material === Material.Tendril || b.material === Material.Lash) continue;
    const half = b.size / 2;
    for (let u = b.at[0] - half + 0.1; u < b.at[0] + half; u += 0.75)
        for (let y = b.at[1] - half + 0.1; y < b.at[1] + half; y += 0.75) for (let s = b.at[2] - half + 0.1; s < b.at[2] + half; s += 0.75) filled.add(key(u, y, s));
}
const inQuarter = (u: number, s: number) => u > QUARTER.u0 && u < QUARTER.u1 && s > QUARTER.s0 && s < QUARTER.s1;

describe('the quarter behind the street', () => {
    integration('is reached through the left-hand row’s ground floors: open, lined, and only there', () => {
        // nothing of a building in a way through, but its lining at its sides and over it
        // (the great mouth gapes far below all of it)
        const inside = blocks.filter((b) => b.material < Material.Gum && inPassage(b.at[0], b.at[1], b.at[2]));
        for (const b of inside)
            // (and the camera over the alley's mouth)
            expect([Material.Concrete, Material.Stone, Material.Asphalt, Material.Cool, Material.Metal, Material.Screen]).toContain(b.material);
        for (const p of PASSAGES) {
            const middle = (p.s0 + p.s1) / 2;
            // at head height down its middle, nothing in the way
            for (let u = -HALF - 1; u > -28 - WIDER; u -= 0.75)
                expect(
                    blocks.some(
                        (b) => Math.abs(b.at[0] - u) < b.size / 2 + 0.3 && Math.abs(b.at[1] - (FLOOR + 4)) < b.size / 2 + 0.3 && Math.abs(b.at[2] - middle) < b.size / 2 + 0.3
                    ),
                    `${p.name} at ${u}`
                ).toBe(false);
            // each goes through one building of the row, short of its back
            const through = BUILDINGS.find((b) => b.side < 0 && b.s0 <= middle && b.s1 > middle)!;
            expect(-HALF - through.depth).toBeGreaterThan(-32 - WIDER);
        }
    });

    it('has ground under every step of the chase in it', () => {
        for (const [word, marks] of Object.entries(RUNS))
            for (const [u, s, lift = 0] of marks) if (inQuarter(u, s) && lift === 0) expect(filled.has(key(u, FLOOR, s)), `${word} at ${u}, ${s}`).toBe(true);
    });

    it('has a covered shopping street: a glass roof over it, lit shops either side', () => {
        const { u0, u1, s0, s1, roof } = SHOTENGAI;
        const under = blocks.filter((b) => b.at[0] > u0 && b.at[0] < u1 && b.at[2] > s0 && b.at[2] < s1 && b.at[1] > roof - 1);
        expect(under.filter((b) => b.material === Material.Glass).length).toBeGreaterThan(300);
        const fronts = blocks.filter((b) => b.material === Material.Warm && b.at[2] > s0 && b.at[2] < s1 && (Math.abs(b.at[0] - u0) < 1 || Math.abs(b.at[0] - u1) < 1));
        expect(fronts.length).toBeGreaterThan(100);
    });

    it('carries the line on arches across it, a bar lit in some', () => {
        const piers = blocks.filter(
            (b) => b.at[0] < ARCHES.u1 && b.at[0] > ARCHES.u0 && Math.abs(b.at[2] - RAIL.s) < ARCHES.half && b.at[1] < FLOOR + 3 && b.material === Material.Concrete
        );
        expect(piers.length).toBeGreaterThan(30);
        const bars = blocks.filter((b) => b.material === Material.Lantern && Math.abs(b.at[2] - RAIL.s) < ARCHES.half);
        expect(bars.length).toBeGreaterThanOrEqual(2);
    });

    it('is closed in: from where you run in it, wherever you look level or a little up, a wall is near', () => {
        const points: [number, number][] = [
            [CLIMB_FOOT[0], CLIMB_FOOT[1]],
            [(SHOTENGAI.u0 + SHOTENGAI.u1) / 2, 58],
            [-68 - WIDER, 36]
        ];
        for (const [u, s] of points)
            for (const up of [0, 0.08, 0.16])
                for (let turn = 0; turn < 360; turn += 3) {
                    const angle = (turn * Math.PI) / 180;
                    let hit = false;
                    for (let d = 1; d < LENGTH + 230 && !hit; d += 0.75) hit = filled.has(key(u + Math.sin(angle) * d, STREET_FEET + EYES + d * up, s + Math.cos(angle) * d));
                    expect(hit, `${u}, ${s}: ${turn}°, ${up} up`).toBe(true);
                }
    });
});
