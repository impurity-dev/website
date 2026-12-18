import { describe, expect, it } from 'vitest';
import { easeFov, fovFor, RUSH_FOV } from './rush';

describe('speed felt in the lens', () => {
    it('widens at a run, and more through the air, never for a climb or a slide', () => {
        expect(fovFor(1, { running: false, move: undefined })).toBe(1);
        expect(fovFor(1, { running: true, move: undefined })).toBeCloseTo(1 + RUSH_FOV.run);
        expect(fovFor(1, { running: true, move: 'leap' })).toBeCloseTo(1 + RUSH_FOV.run + RUSH_FOV.flung);
        expect(fovFor(1, { running: true, move: 'climb' })).toBeCloseTo(1 + RUSH_FOV.run);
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
