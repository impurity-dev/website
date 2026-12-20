import { describe, expect, it, vi } from 'vitest';
import { LAMP_COUNT } from '#lib/engine/effects/light/lamps';
import { clearOf, HALL_GLASS, roomRoof, shelterOf } from './arcade-set';
import { lampPool, lampsAt } from './arcade-lights';
import { HALL, ROOM } from '#lib/visit/arcade/room/room';
import { Track } from '#lib/visit/arcade/cabinets/track';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

describe('the arcade’s roof', () => {
    it('keeps the rain off past its walls and well over its ceiling', () => {
        const frame = {
            at: (p: [number, number, number]) => p,
            x: [1, 0, 0] as [number, number, number],
            z: [0, 0, 1] as [number, number, number]
        };
        const roof = roomRoof(frame);
        expect(roof.across).toBeGreaterThan(ROOM.right);
        expect(roof.along * 2).toBeGreaterThan(ROOM.back - ROOM.front);
        expect(roof.top).toBeGreaterThan(ROOM.ceiling + 10);
    });
});

describe('the arcade’s light and glass', () => {
    it('chooses sixteen at most from a pool of more, the ones nearest the eyes', () => {
        const snap = new Track().snapshot();
        const pool = lampPool(1, snap, 0);
        expect(pool.length).toBeGreaterThan(LAMP_COUNT);
        const front = lampsAt(1, snap, 0, [0, 7, 10]);
        const hall = lampsAt(1, snap, 0, [0, -4, 100]);
        expect(front.length).toBeLessThanOrEqual(LAMP_COUNT);
        expect(hall.length).toBeLessThanOrEqual(LAMP_COUNT);
        // the cabinets light the front, the hall's own the hall
        expect(front.filter((l) => l.at[2] > 60).length).toBeLessThan(hall.filter((l) => l.at[2] > 60).length);
        expect(hall.filter((l) => l.at[2] > 60).length).toBeGreaterThan(8);
    });

    it('moves: a lamp breathes with the time, the searchlight sweeps, the line flares for a lap', () => {
        const snap = new Track().snapshot();
        const [a, b] = [lampPool(0, snap, 0), lampPool(2.3, snap, 0)];
        expect(a.map((l) => l.radius)).not.toEqual(b.map((l) => l.radius));
        expect(a.map((l) => l.at)).not.toEqual(b.map((l) => l.at));
        const flared = lampPool(0, snap, 1);
        expect(Math.max(...flared.map((l) => l.radius))).toBeGreaterThan(Math.max(...a.map((l) => l.radius)));
    });

    it('lays the glass along the deck’s edge, over the pit and not over the opening', () => {
        expect(HALL_GLASS.at[2]).toBeGreaterThan(HALL.z + 2);
        expect(HALL_GLASS.at[0] - HALL_GLASS.width / 2).toBeCloseTo(HALL.deck.from);
        expect(HALL_GLASS.height).toBeGreaterThan(2);
    });

    it('raves in the hall: many colours, flashing on the beat, each lamp its own hue', () => {
        const snap = new Track().snapshot();
        const inHall = (t: number) => lampPool(t, snap, 0).filter((l) => l.at[2] > HALL.z && l.at[1] < 10);
        const [a, b] = [inHall(0.1), inHall(0.35)];
        const hues = new Set(a.map((l) => l.colour.map((c) => c.toFixed(1)).join()));
        expect(hues.size).toBeGreaterThan(5);
        expect(a.map((l) => l.colour)).not.toEqual(b.map((l) => l.colour));
        // across a beat each lamp swings between bright and dim
        const radii = Array.from({ length: 20 }, (_, i) => inHall(i * 0.025)[0].radius);
        expect(Math.max(...radii)).toBeGreaterThan(Math.min(...radii) * 2);
    });
});

describe('the arcade’s air', () => {
    it('is clear inside, and the street’s fog from far off', () => {
        const mid = (ROOM.left + ROOM.right) / 2;
        expect(shelterOf([mid, 5, (ROOM.front + ROOM.back) / 2])).toBe(1);
        expect(shelterOf([mid, 5, ROOM.front - 120])).toBe(0);
        const near = shelterOf([mid, 5, ROOM.front - 20]);
        expect(near).toBeGreaterThan(0);
        expect(near).toBeLessThan(1);
    });

    it('keeps the arcade’s palette (above one half) at every distance', () => {
        expect(clearOf(0)).toBeGreaterThan(0.5);
        expect(clearOf(1)).toBe(1);
    });
});
