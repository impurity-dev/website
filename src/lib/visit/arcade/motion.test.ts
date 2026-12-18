import { describe, expect, it } from 'vitest';
import { Material } from '#lib/engine/voxels/town';
import { ballAt, clawAt, CLAW, flipAt, movers, MOVERS } from './motion';
import { PINBALL, PINBALLS } from '#lib/visit/arcade/room/interior';
import { ROOM } from '#lib/visit/arcade/room/room';

describe('what moves in the arcade', () => {
    it('is always the same number of cubes, all in the room', () => {
        for (const t of [0, 1.7, 5, 9.3, 14, 100, 1234.5]) {
            const cubes = movers(t);
            expect(cubes).toHaveLength(MOVERS);
            for (const c of cubes) {
                expect(c.at[0]).toBeGreaterThan(ROOM.left);
                expect(c.at[0]).toBeLessThan(ROOM.right);
                expect(c.at[1]).toBeGreaterThan(0);
                expect(c.at[1]).toBeLessThan(ROOM.ceiling);
            }
        }
    });

    it('sends the claw out, down, up and home each round, never out of its case', () => {
        const down = [];
        for (let t = 0; t < CLAW.loop * 3; t += 0.1) {
            const c = clawAt(t);
            expect(c.x).toBeGreaterThanOrEqual(CLAW.x[0] - 1);
            expect(c.x).toBeLessThanOrEqual(CLAW.x[1] + 1);
            expect(c.z).toBeGreaterThanOrEqual(CLAW.z[0] - 1);
            expect(c.z).toBeLessThanOrEqual(CLAW.z[1] + 1);
            expect(c.y).toBeGreaterThanOrEqual(CLAW.floor - 1e-6);
            down.push(c.y);
        }
        expect(Math.min(...down)).toBeLessThan(CLAW.floor + 0.1);
        expect(Math.max(...down)).toBeGreaterThan(CLAW.rail - 1.5);
        expect(clawAt(0).holds).toBe(false);
        expect(clawAt(CLAW.loop * 0.6).holds).toBe(true);
    });

    it('keeps each ball on its table, and flicks the flippers sometimes', () => {
        PINBALLS.forEach((_, i) => {
            let flicked = 0;
            for (let t = 0; t < 60; t += 0.05) {
                const { a, d } = ballAt(i, t);
                expect(Math.abs(a)).toBeLessThan(PINBALL.width / 2);
                expect(d).toBeGreaterThan(0);
                expect(d).toBeLessThan(PINBALL.length);
                if (flipAt(i, t) > 0.5) flicked += 1;
            }
            expect(flicked).toBeGreaterThan(0);
        });
    });

    it('turns the mirror ball: its facets are in a new place a moment on', () => {
        const [a, b] = [movers(0), movers(1.5)];
        const facets = (m: typeof a) => m.filter((c) => c.material === Material.Neon).slice(-8);
        expect(facets(a).some((c, k) => c.at[0] !== facets(b)[k].at[0])).toBe(true);
    });
});
