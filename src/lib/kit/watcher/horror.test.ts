import { describe, expect, it } from 'vitest';
import { beamFlicker, nearness, rounds, slowLid, twitch, unfold } from './horror';

describe('horror curves', () => {
    it('keeps a beam between 0.45 and 1 of itself', () => {
        for (let t = 0; t < 20; t += 0.07) {
            const v = beamFlicker(t, 0.5, 2);
            expect(v).toBeGreaterThanOrEqual(0.45);
            expect(v).toBeLessThanOrEqual(1);
        }
    });

    it('holds the lid half open, and draws it shut now and then', () => {
        const lids = Array.from({ length: 200 }, (_, i) => slowLid(i * 0.1, 1));

        expect(Math.max(...lids)).toBeLessThanOrEqual(0.65 + 1e-9);
        expect(Math.min(...lids)).toBeLessThan(0.2);
    });

    it('unfolds its limbs as it hunts, all the way when it dives', () => {
        expect(unfold(0, false)).toBe(0);
        expect(unfold(1, false)).toBeGreaterThan(unfold(0.5, false));
        expect(unfold(0, true)).toBe(1);
    });

    it('stands still on its rounds for a moment each period, and looks at you then', () => {
        const stopped = Array.from({ length: 200 }, (_, i) => rounds(0, i * 0.1)).filter((r, i, all) => i > 0 && r.time === all[i - 1].time);

        expect(stopped.length).toBeGreaterThan(10);
        expect(stopped.some((r) => r.glance > 0.9)).toBe(true);
        expect(rounds(0, 1).glance).toBe(0);
    });

    it('jerks wildly as it falls, calming after, and not before', () => {
        expect(twitch(-1)).toBe(0);
        expect(twitch(0)).toBeGreaterThan(0.9);
        expect(twitch(20)).toBeLessThan(0.6);
    });

    it('is nearest beside you and none when far', () => {
        expect(nearness(0)).toBe(1);
        expect(nearness(100)).toBe(0);
        expect(nearness(20)).toBeGreaterThan(nearness(30));
    });
});
