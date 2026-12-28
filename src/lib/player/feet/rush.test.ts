import { describe, expect, it } from 'vitest';
import { easeFov, fovFor, LENS_CAP, RECOIL_DIP, RUSH_FOV } from './rush';

describe('speed felt in the lens', () => {
    it('widens at a run, and more through the air, never for a climb or a slide', () => {
        expect(fovFor(1, { running: false, move: undefined })).toBe(1);
        expect(fovFor(1, { running: true, move: undefined })).toBeCloseTo(1 + RUSH_FOV.run);
        expect(fovFor(1, { running: false, move: undefined }, 0, 0, -0.04)).toBeCloseTo(0.96);
        expect(fovFor(1, { running: true, move: 'leap' })).toBeCloseTo(1 + RUSH_FOV.run + RUSH_FOV.flung);
        expect(fovFor(1, { running: true, move: 'climb' })).toBeCloseTo(1 + RUSH_FOV.run);
    });

    it('dips the lens with a shot’s recoil, never past its cap, and not at all with none', () => {
        const still = { running: false, move: undefined } as const;
        expect(fovFor(1, still, 0)).toBe(1);
        expect(fovFor(1, still, 1)).toBeCloseTo(1 - RECOIL_DIP.most);
        expect(fovFor(1, still, 0.5)).toBeGreaterThan(fovFor(1, still, 1));
        // asked for more than there is, it stops at the cap; less than none, it does not widen
        expect(fovFor(1, still, 9)).toBeCloseTo(1 - RECOIL_DIP.most);
        expect(fovFor(1, still, -3)).toBe(1);
    });

    it('eases to what is wanted, never jumping', () => {
        const next = easeFov(1, 1.2, 1 / 60);
        expect(next).toBeGreaterThan(1);
        expect(next).toBeLessThan(1.05);
        let now = 1;
        for (let i = 0; i < 120; i++) now = easeFov(now, 1.2, 1 / 60);
        expect(now).toBeCloseTo(1.2, 2);
    });

    it('never stacks the run, the kick, the room round a target and the dip past the one cap', () => {
        const flung = { running: true, move: 'leap' } as const;
        expect(fovFor(1, flung, 0, 0.35)).toBeCloseTo(1 + LENS_CAP.wide);
        expect(fovFor(1, flung, 0, 9)).toBeCloseTo(1 + LENS_CAP.wide);
        expect(fovFor(1, { running: false, move: undefined }, 1, 0)).toBeGreaterThanOrEqual(1 - LENS_CAP.narrow);
        // the room alone widens it, the dip takes some back
        expect(fovFor(1, { running: false, move: undefined }, 0, 0.2)).toBeCloseTo(1.2);
        expect(fovFor(1, { running: false, move: undefined }, 1, 0.2)).toBeCloseTo(1.2 - RECOIL_DIP.most);
    });

    it('never changes the lens by more than its rate, however far it is asked to go', () => {
        let now = 1;
        for (let i = 0; i < 60; i++) {
            const next = easeFov(now, 1 + LENS_CAP.wide, 1 / 60);
            expect(Math.abs(next - now) / now).toBeLessThanOrEqual(LENS_CAP.rate / 60 + 1e-9);
            now = next;
        }
        expect(easeFov(1, 0.5, 1 / 60)).toBeGreaterThanOrEqual(1 - LENS_CAP.rate / 60 - 1e-9);
    });
});
