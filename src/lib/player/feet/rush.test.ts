import { describe, expect, it } from 'vitest';
import { easeFov, fovFor, RECOIL_DIP, RUSH_FOV } from './rush';

describe('speed felt in the lens', () => {
    it('widens at a run, and more through the air, never for a climb or a slide', () => {
        expect(fovFor(1, { running: false, move: undefined })).toBe(1);
        expect(fovFor(1, { running: true, move: undefined })).toBeCloseTo(1 + RUSH_FOV.run);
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
});
