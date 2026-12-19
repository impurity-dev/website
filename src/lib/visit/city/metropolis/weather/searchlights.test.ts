import { describe, expect, it } from 'vitest';
import { searchlightsAt, SEARCHLIGHTS } from './searchlights';

describe('the city’s searchlights', () => {
    it('is a few shafts, none red (never the Watcher’s)', () => {
        const shafts = searchlightsAt(0);

        expect(shafts).toHaveLength(SEARCHLIGHTS);
        for (const s of shafts) expect(s.tint![0] < 0.99 || s.tint![1] > 0.2).toBe(true);
    });

    it('rises from a roof and points up and out, a long way', () => {
        for (const s of searchlightsAt(3)) {
            expect(s.tip[1]).toBeGreaterThan(s.apex[1]);
            expect(Math.hypot(...s.tip.map((v, i) => v - s.apex[i]))).toBeCloseTo(420, 0);
        }
    });

    it('swings with time, and is the same at the same time', () => {
        expect(searchlightsAt(1)).toEqual(searchlightsAt(1));
        expect(searchlightsAt(1)[0].tip).not.toEqual(searchlightsAt(20)[0].tip);
        expect(searchlightsAt(1)[0].apex).toEqual(searchlightsAt(20)[0].apex);
    });
});
