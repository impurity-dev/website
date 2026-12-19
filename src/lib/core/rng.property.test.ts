import { describe, expect } from 'vitest';
import { fc, property } from '#lib/_test/property';
import { hashString, rng } from './rng';

describe('rng, for any seed', () => {
    property('gives the same sequence, and every value in [0, 1)', [fc.integer(), fc.integer({ min: 1, max: 200 })], (seed, count) => {
        const [a, b] = [rng(seed), rng(seed)];
        for (let i = 0; i < count; i++) {
            const value = a();
            expect(value).toBe(b());
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThan(1);
        }
    });

    property('treats a seed and the same seed past 32 bits alike', [fc.integer({ min: 0, max: 2 ** 31 })], (seed) => {
        expect(rng(seed + 2 ** 32)()).toBe(rng(seed)());
    });

    property('hashes the same text to the same unsigned 32 bit number', [fc.string()], (text) => {
        const hash = hashString(text);
        expect(hash).toBe(hashString(text));
        expect(Number.isInteger(hash) && hash >= 0 && hash < 2 ** 32).toBe(true);
    });
});
