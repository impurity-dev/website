import { describe, expect, it } from 'vitest';
import { RISE_RANGE, riseBearing, riseCues, riseLoudness } from './rise';

const level = (d: number) => Math.max(...riseCues(d, 0.6, 0).map((c) => c.level));

describe('ground rising, heard', () => {
    it('is louder the nearer, and silent at and past the range', () => {
        expect(level(5)).toBeGreaterThan(level(30));
        expect(level(30)).toBeGreaterThan(level(55));
        expect(riseCues(RISE_RANGE, 0.6, 0)).toEqual([]);
        expect(riseLoudness(1000)).toBe(0);
    });
    it('grinds low (80 to 200 Hz) under a short splash, and never clips', () => {
        const cues = riseCues(0, 1, 0.5);
        const grind = cues.find((c) => c.what === 'burst' && c.band === 'lowpass')!;
        expect(grind.from).toBeGreaterThanOrEqual(80);
        expect(grind.from).toBeLessThanOrEqual(200);
        expect(cues.some((c) => c.what === 'burst' && c.band === 'bandpass')).toBe(true);
        for (const c of cues) {
            expect(c.level).toBeLessThanOrEqual(0.35);
            expect(c.pan).toBe(0.5);
        }
    });
    it('pans to the side it comes from', () => {
        // looking along +X, ground at -Z is to the right
        expect(riseBearing([0, 0], 0, [10, -10])).toBeGreaterThan(0.3);
        expect(riseBearing([0, 0], 0, [10, 10])).toBeLessThan(-0.3);
        expect(Math.abs(riseBearing([0, 0], 0, [10, 0]))).toBeLessThan(0.01);
    });
});
