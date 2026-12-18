import { describe, expect, it } from 'vitest';
import { awayFrom, BRIDGE, courseAt, FIGURE, heightAt, LAP_LENGTH, MIDDLE, middleAt, slopeAt, SPECTATORS, WIDTH } from './course';
import { HALL, ROOM } from '#lib/visit/arcade/room/room';

describe('the kart course', () => {
    it('is a figure of eight: long, bending both ways, and crossing itself once', () => {
        expect(LAP_LENGTH).toBeGreaterThan(225);
        let left = 0;
        let right = 0;
        for (let i = 0; i < MIDDLE.length; i++) {
            const [a, b, c] = [MIDDLE[i], MIDDLE[(i + 1) % MIDDLE.length], MIDDLE[(i + 2) % MIDDLE.length]];
            const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
            if (cross > 1e-4) left++;
            if (cross < -1e-4) right++;
        }
        expect(left).toBeGreaterThan(120);
        expect(right).toBeGreaterThan(120);
        // the two ways meet at the crossing, and nowhere else
        const near = MIDDLE.map((p, i) => ({ p, i })).filter(({ p }) => Math.hypot(p[0], p[1] - FIGURE.z) < WIDTH);
        const [first, last] = [near[0].i, near.at(-1)!.i];
        expect(last - first).toBeGreaterThan(MIDDLE.length / 4);
    });

    it('closes on itself, and is smooth: no sharp turn between steps', () => {
        const [a, b] = [middleAt(0).at, middleAt(1).at];
        expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(1e-6);
        for (let i = 0; i < MIDDLE.length; i++) {
            const [p, q, r] = [MIDDLE[i], MIDDLE[(i + 1) % MIDDLE.length], MIDDLE[(i + 2) % MIDDLE.length]];
            const turn = Math.abs(Math.atan2(r[0] - q[0], r[1] - q[1]) - Math.atan2(q[0] - p[0], q[1] - p[1]));
            expect(Math.min(turn, Math.PI * 2 - turn)).toBeLessThan(0.1);
        }
    });

    it('keeps its lane and its tyre walls inside the pit, clear of the stair and the deck', () => {
        for (const [x, z] of MIDDLE) {
            expect(Math.abs(x) + WIDTH / 2 + 1.4).toBeLessThan(HALL.stair.x[0] - 0.3);
            expect(z + WIDTH / 2 + 1.4).toBeLessThan(ROOM.back - 1);
            expect(z - WIDTH / 2 - 1.4).toBeGreaterThan(HALL.z + HALL.deck.out);
        }
    });

    it('rises on a ramp to a level bridge over the crossing, and is on the ground everywhere else', () => {
        const heights = Array.from({ length: 400 }, (_, i) => heightAt(i / 400));
        expect(Math.max(...heights)).toBeCloseTo(BRIDGE.height);
        expect(Math.min(...heights)).toBe(0);
        // at the crossing, the raised way is over it and the other is on the ground
        const raised = MIDDLE.map((p, i) => ({ p, h: heightAt(i / MIDDLE.length) })).filter(({ p }) => Math.hypot(p[0], p[1] - FIGURE.z) < 2);
        expect(Math.max(...raised.map((r) => r.h))).toBeCloseTo(BRIDGE.height);
        expect(Math.min(...raised.map((r) => r.h))).toBe(0);
        // ramps climb gently: never steeper than a third
        for (let i = 0; i < 800; i++) expect(Math.abs(slopeAt(i / 800))).toBeLessThan(0.33);
    });

    it('leaves room under the bridge for a kart and its driver (some seven units)', () => {
        expect(BRIDGE.height - 1.2).toBeGreaterThan(7);
    });

    it('puts a lane either side of the middle, and the crowd off it', () => {
        const [a, b] = [courseAt(0.3, -1).at, courseAt(0.3, 1).at];
        expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeCloseTo(WIDTH * 0.6);
        expect(SPECTATORS.length).toBeGreaterThan(14);
        for (const s of SPECTATORS) {
            expect(awayFrom(...s.at)).toBeGreaterThan(WIDTH / 2 + 1.2);
            expect(Math.hypot(...s.faces)).toBeCloseTo(1);
        }
    });
});
