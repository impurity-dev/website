import { describe, expect, it } from 'vitest';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { fromSite, STREET_SITE } from '#lib/kit/atlas';
import { blocked, LANDMARKS, LINKS } from '#lib/visit/city/metropolis/nav/nav';
import { BAYS, GATES, inGate, RAMPART, rampartBlocks, TOWERS } from './rampart';
import { TOWNS, townPoints } from '#lib/visit/city/metropolis/wards/towns';
import { integration } from '#lib/_test/integration';

const blocks = rampartBlocks();

/** The cubes, hashed on the ground, so a point is asked only about its neighbours. */
const TILE = 12;
const tiles = new Map<string, Vec3Tuple[]>();
for (const { at } of blocks) {
    const key = `${Math.floor(at[0] / TILE)},${Math.floor(at[2] / TILE)}`;
    if (!tiles.has(key)) tiles.set(key, []);
    tiles.get(key)!.push(at);
}

/** Whether any cube is within `reach` (up to a tile) of a point on every axis. */
const nearest = (x: number, y: number, z: number, reach: number) =>
    [-1, 0, 1].some((i) =>
        [-1, 0, 1].some((k) =>
            tiles
                .get(`${Math.floor(x / TILE) + i},${Math.floor(z / TILE) + k}`)
                ?.some((c) => Math.abs(c[0] - x) < reach && Math.abs(c[1] - y) < reach && Math.abs(c[2] - z) < reach)
        )
    );

describe('the outer wall', () => {
    it('steps back tier by tier, no two neighbouring bays alike', () => {
        const [a, b, c] = RAMPART.tiers;
        expect(b.d0).toBeGreaterThan(a.d0);
        expect(c.d0).toBeGreaterThan(b.d0);
        BAYS.forEach((bay, i) => {
            expect(bay.tops[0]).toBeLessThan(bay.tops[1]);
            expect(bay.tops[1]).toBeLessThan(bay.tops[2]);
            if (i) expect(bay.tops).not.toEqual(BAYS[i - 1].tops);
        });
        expect(TOWERS).toHaveLength(RAMPART.line.length);
    });

    it('stays outside every ward', () => {
        const inside = (x: number, z: number) =>
            RAMPART.line.reduce((odd, [ax, az], i) => {
                const [bx, bz] = RAMPART.line[(i + 1) % RAMPART.line.length];
                const crosses = az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax);
                return crosses ? !odd : odd;
            }, false);
        for (const town of TOWNS) {
            if (town.ward === 'west-bank') continue;
            expect(
                townPoints(town).every(([x, , z]) => inside(x, z)),
                town.ward
            ).toBe(true);
        }
    });

    integration('blocks no way and no stand', () => {
        for (const { at } of Object.values(LANDMARKS)) expect(nearest(at[0], at[1] + 4, at[2], 6)).toBe(false);
        for (const link of LINKS()) for (const leg of link.legs) for (const [x, y, z] of leg.points) expect(nearest(x, y + 3, z, 3), `${x},${y},${z}`).toBe(false);
        expect(blocked([0, 10, -200])).toBe(false);
    });

    it('opens for the boats and the bridge', () => {
        expect(GATES.length).toBeGreaterThan(0);
        for (const { at } of GATES) {
            expect(inGate(at[0], at[1] + 2, at[2])).toBe(true);
            expect(nearest(at[0], at[1] + 3, at[2], 5)).toBe(false);
        }
    });

    it('keeps clear of the street you come in by, and is not too many cubes', () => {
        expect(blocks.every((b) => fromSite(STREET_SITE, b.at[0], b.at[2]) > 0)).toBe(true);
        expect(blocks.length).toBeLessThan(180_000);
    });
});
