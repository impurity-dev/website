import { describe, expect, it } from 'vitest';
import { CITY_HOLOGRAMS } from './city-holograms';

describe('the city’s holograms', () => {
    it('hangs ten sheets of light, each with a size and a colour', () => {
        expect(CITY_HOLOGRAMS).toHaveLength(10);
        for (const h of CITY_HOLOGRAMS) {
            expect(h.wide).toBeGreaterThan(0);
            expect(h.high).toBeGreaterThan(0);
            expect(h.tint.every((c) => c >= 0 && c <= 1)).toBe(true);
        }
    });

    it('turns each to look out west over the water', () => {
        for (const h of CITY_HOLOGRAMS) expect(Math.sin(h.transform.rotation[1])).toBeLessThan(0);
    });

    it('hangs each over the ground, none at the same place as another', () => {
        expect(CITY_HOLOGRAMS.every((h) => h.at[1] > 0)).toBe(true);
        expect(new Set(CITY_HOLOGRAMS.map((h) => h.at.join())).size).toBe(CITY_HOLOGRAMS.length);
    });
});
