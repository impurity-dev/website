import { describe, expect, it } from 'vitest';
import { LIGHTNING, strikeAt, struckBetween } from './lightning';

const times = Array.from({ length: 12000 }, (_, i) => i * 0.02);

describe('lightning', () => {
    it('strikes now and then, never for long, and is the same each time asked', () => {
        const lit = times.filter((t) => strikeAt(t).bright > 0.05);
        expect(lit.length).toBeGreaterThan(0);
        expect(lit.length / times.length).toBeLessThan(0.15);
        for (const t of lit.slice(0, 50)) expect(strikeAt(t)).toEqual(strikeAt(t));
        for (const t of times) {
            const { bright } = strikeAt(t);
            expect(bright).toBeGreaterThanOrEqual(0);
            expect(bright).toBeLessThanOrEqual(1);
        }
    });

    it('comes from all round the sky', () => {
        const quarters = new Set(
            times
                .map(strikeAt)
                .filter((s) => s.bright > 0)
                .map((s) => Math.floor(s.bearing / (Math.PI / 2)))
        );
        expect(quarters.size).toBe(4);
        expect(LIGHTNING.lasts).toBeLessThan(LIGHTNING.every);
    });
});

describe('hearing it', () => {
    it('says once when each strike begins', () => {
        let began = 0;
        let lit = false;
        let strikes = 0;
        for (let t = 0; t < 120; t += 1 / 60) {
            if (struckBetween(t, t + 1 / 60)) began++;
            const now = strikeAt(t + 1 / 60).bright > 0;
            if (now && !lit) strikes++;
            lit = now;
        }
        expect(began).toBe(strikes);
        expect(began).toBeGreaterThan(10);
    });
});
