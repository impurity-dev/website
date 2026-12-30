import { describe, expect, it } from 'vitest';
import { WORLD_FRAME } from '#lib/engine/voxels/town';
import { driversAt, madeLap, kartRoom, KART, KartPart, kartPose, PARTS, roleOf, ROLES, shownAt } from './karts';
import { awayFrom, WIDTH } from './course';
import { HALL, ROOM } from '#lib/visit/arcade/room/room';
import { Track, type Kart } from './track';
import type { Frame } from '#lib/engine/voxels/town';

/** All of a kart's parts as matrices, as the batch lays them. */
const kartMatrices = (frame: Frame, kart: Kart) => {
    const out = new Float32Array(PARTS.length * 16);
    PARTS.forEach((part, i) => {
        const item = new KartPart({ part });
        item.set(kartPose(frame, kart));
        item.writeMatrix(out, i * 16);
    });
    return out;
};

describe('the karts on the loop', () => {
    it('stand on the oval, on the floor of the pit, heading along it', () => {
        const t = new Track();
        for (let i = 0; i < 25; i++) t.tick(0.4);
        for (const k of t.snapshot().karts) {
            const { at, forward, across } = kartPose(WORLD_FRAME, k);
            expect(Math.abs(at[0])).toBeLessThan(ROOM.right);
            expect(at[2]).toBeGreaterThan(HALL.z);
            expect(at[2]).toBeLessThan(ROOM.back);
            expect(awayFrom(at[0], at[2])).toBeLessThan(WIDTH / 2);
            expect(at[1]).toBeCloseTo(-HALL.pit);
            expect(Math.hypot(forward[0], forward[2])).toBeCloseTo(1);
            expect(forward[0] * across[0] + forward[2] * across[2]).toBeCloseTo(0);
        }
    });

    it('are drawn part by part: a body, four wheels, a wing, with the part in the matrix', () => {
        const k = new Track().snapshot().karts[0];
        const m = kartMatrices(WORLD_FRAME, k);
        expect(m).toHaveLength(PARTS.length * 16);
        expect(PARTS.filter((p) => p.part === 2)).toHaveLength(4);
        expect(PARTS.some((p) => p.part === 3)).toBe(true);
        expect([...m].filter((_, i) => i % 16 === 3).sort()).toEqual(PARTS.map((p) => p.part).sort());
    });

    it('seat a driver in each kart, facing the way it goes, riding on it', () => {
        const t = new Track();
        for (let i = 0; i < 10; i++) t.tick(0.4);
        const snap = t.snapshot();
        const drivers = driversAt(snap);
        expect(drivers).toHaveLength(snap.karts.length);
        drivers.forEach((d, i) => {
            expect(d.pose).toBe('sit');
            expect(d.at[1]).toBeCloseTo(-HALL.pit + KART.driverAt);
            expect(Math.hypot(...d.faces)).toBeCloseTo(1);
            expect(Math.hypot(d.at[0] - kartPose(WORLD_FRAME, snap.karts[i]).at[0], d.at[2] - kartPose(WORLD_FRAME, snap.karts[i]).at[2])).toBeLessThan(1);
        });
    });

    it('show who leads, who is down, and who is cut off', () => {
        const t = new Track();
        t.partition();
        t.kill(1);
        const s = t.snapshot();
        expect(roleOf(s.karts[0], s)).toBe(ROLES.leading);
        expect(roleOf(s.karts[1], s)).toBe(ROLES.down);
        expect(s.karts.some((k) => roleOf(k, s) === ROLES.cutOff)).toBe(true);
        expect(shownAt(s.karts[3])).toBeGreaterThan(shownAt(s.karts[0]));
    });

    it('tell of a lap made when a kart crosses the line, and not when a heal puts it on', () => {
        expect(madeLap(0.97, 1.02)).toBe(true);
        expect(madeLap(1.2, 1.25)).toBe(false);
        // a jump past the line, a heal or a retry, is no lap
        expect(madeLap(0.2, 3)).toBe(false);
        expect(madeLap(2.1, 0.5)).toBe(false);
        expect(madeLap(undefined, 1.5)).toBe(false);
    });

    it('run on a figure of eight, up the ramp and over the bridge, tipped to the slope they are on', () => {
        const heights = new Set<number>();
        const t = new Track();
        for (let i = 0; i < 400; i++) {
            t.tick(0.25);
            const k = t.snapshot().karts[0];
            heights.add(Math.round(kartRoom(k).at[1]));
            if (Math.abs(kartRoom(k).slope) > 0.1) {
                const m = kartMatrices(WORLD_FRAME, k);
                // the up of the body leans back as the way climbs
                expect(Math.abs(m[4 + 0]) + Math.abs(m[4 + 2])).toBeGreaterThan(0.1 * 0.8);
            }
        }
        expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(5);
    });
});
