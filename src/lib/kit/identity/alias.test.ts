import { describe, expect, it } from 'vitest';
import { rng } from '#lib/core/data/rng';
import { buildAlias } from './alias';

describe('buildAlias', () => {
    it('is a handle with no spaces, ending in two hex digits', () => {
        for (let seed = 0; seed < 40; seed++) expect(buildAlias(rng(seed))).toMatch(/^[a-z]+_[a-z]+\.[0-9a-f]{2}$/);
    });

    it('is the same for the same random, and varies with it', () => {
        expect(buildAlias(rng(1))).toBe(buildAlias(rng(1)));
        expect(new Set(Array.from({ length: 30 }, (_, i) => buildAlias(rng(i)))).size).toBeGreaterThan(20);
    });
});
