import { describe, expect, it } from 'vitest';
import { TOWNS, townPoints } from '#lib/visit/city/metropolis/wards/towns';
import { boats, LANES, WATER } from '#lib/visit/city/metropolis/life/city-traffic';
import { cableAt, FAR_SHORE, FAR_TOWERS, LANDINGS, roadAt, PIERS, SPAN_BRIDGE, waterfrontBlocks, WATERFRONT_FRAME } from './waterfront';
import { integration } from '#lib/_test/integration';

const blocks = waterfrontBlocks();
const { across, deck, pylons, top } = SPAN_BRIDGE;
const points = blocks.map((b) => ({ ...b, world: WATERFRONT_FRAME.at(b.at) }));

describe('the bridge over the water', () => {
    it('is high enough for every ship to pass under, and its feet stand out of their lanes', () => {
        const tallest = Math.max(...boats().flatMap((m) => m.parts.map((p) => p.at[1] + p.size[1] / 2)));
        // the first three lanes are the ones that cross its line
        for (const lane of LANES.slice(0, 3)) {
            const [x, , z] = lane[0];
            const near = points.filter(({ world, at }) => {
                const along = (p: number[]) => {
                    const [ox, , oz] = WATERFRONT_FRAME.at([0, 0, 0]);
                    return (p[0] - ox) * WATERFRONT_FRAME.x[0] + (p[2] - oz) * WATERFRONT_FRAME.x[2];
                };
                return Math.abs(along(world) - along([x, 0, z])) < 12 && Math.abs(at[2] - across) < 20;
            });
            expect(near.length).toBeGreaterThan(0);
            for (const b of near) expect(b.at[1] - b.size / 2).toBeGreaterThan(WATER + tallest + 5);
        }
    });

    it('hangs its cables from the pylons’ heads down to the deck midway', () => {
        for (const u of pylons) expect(cableAt(u)).toBeCloseTo(top);
        expect(cableAt((pylons[0] + pylons[1]) / 2)).toBeLessThan(deck + 8);
        for (let u = SPAN_BRIDGE.ends[0]; u <= SPAN_BRIDGE.ends[1]; u++) expect(cableAt(u)).toBeGreaterThanOrEqual(deck);
    });

    it('stands on the water: its pylons and piers reach down into it', () => {
        for (const u of [...pylons, ...PIERS]) expect(blocks.some((b) => Math.abs(b.at[0] - u) < 5 && b.at[1] < WATER)).toBe(true);
    });
});

describe('how big the bridge is', () => {
    // (owner, 2026-12-11: it was far too large for what stands round it)
    it('keeps its pylons well under the tallest of the towers, and its deck narrow', () => {
        expect(top).toBeLessThan(90);
        expect(top).toBeGreaterThan(deck * 2.5);
        expect(SPAN_BRIDGE.half).toBeLessThan(6);
    });
});

describe('where the bridge goes', () => {
    const {
        ends: [far, near]
    } = SPAN_BRIDGE;

    it('comes down to the ground at both ends, without a step on the way', () => {
        expect(roadAt(LANDINGS.far)).toBeCloseTo(LANDINGS.ground);
        expect(roadAt(LANDINGS.near)).toBeCloseTo(LANDINGS.ground);
        expect(roadAt((far + near) / 2)).toBe(deck);
        for (let u = LANDINGS.far; u < LANDINGS.near; u++) expect(Math.abs(roadAt(u + 1) - roadAt(u))).toBeLessThan(0.5);
    });

    it('has road under it all the way from one landing to the other', () => {
        for (let u = LANDINGS.far + 3; u < LANDINGS.near - 3; u += 3)
            expect(
                blocks.some((b) => Math.abs(b.at[0] - u) <= 3 && Math.abs(b.at[2] - across) < 6 && Math.abs(b.at[1] - roadAt(u)) < 4),
                `road at ${u}`
            ).toBe(true);
    });

    it('lands on the far shore, among its buildings', () => {
        const [back, front] = FAR_SHORE.u;
        expect(LANDINGS.far).toBeGreaterThan(back);
        expect(LANDINGS.far).toBeLessThan(front);
        const built = blocks.filter((b) => b.at[0] < front && b.at[1] > LANDINGS.ground + 20);
        expect(built.length).toBeGreaterThan(1000);
    });
});

describe('the towers on the far shore', () => {
    it('stand well over the bridge’s deck, the tallest over its pylons', () => {
        const tops = FAR_TOWERS.map((t) => Math.max(...blocks.filter((b) => b.at[2] > t.s && b.at[2] < t.s + t.wide && b.at[0] < -570).map((b) => b.at[1])));
        for (const y of tops) expect(y).toBeGreaterThan(deck * 4);
        expect(Math.max(...tops)).toBeGreaterThan(top * 3);
    });

    integration('run into none of the city’s wards, and neither does the bridge', () => {
        const city = TOWNS.flatMap(townPoints);
        const cell = (x: number, z: number) => `${Math.round(x / 6)},${Math.round(z / 6)}`;
        const taken = new Set(city.map(([x, , z]) => cell(x, z)));
        const hits = points.filter(({ world }) => taken.has(cell(world[0], world[2])));
        expect(hits.length).toBe(0);
    });
});
