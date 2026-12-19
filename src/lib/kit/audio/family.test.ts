import { describe, expect, it } from 'vitest';
import { DRIFT, EFFECT_FAMILY, familyParts, SIGNATURE } from './family';

describe('families of big sounds', () => {
    const families = ['explosion', 'attack', 'glitch'] as const;

    it('puts each big effect in one family, and the new ones are only their family', () => {
        for (const [, kin] of Object.entries(EFFECT_FAMILY)) {
            expect(families).toContain(kin.family);
            expect(kin.size).toBeGreaterThan(0);
            expect(kin.size).toBeLessThanOrEqual(1);
        }
        expect(EFFECT_FAMILY.blast?.family).toBe('explosion');
        expect(EFFECT_FAMILY.glitch?.family).toBe('glitch');
        expect(EFFECT_FAMILY.crack?.family).toBe('explosion');
        expect(EFFECT_FAMILY.swoop?.family).toBe('attack');
        expect(EFFECT_FAMILY.error?.family).toBe('glitch');
    });

    it('keeps a family’s fundamental at any size, within the drift', () => {
        for (const family of families) {
            for (const size of [0, 0.5, 1]) {
                for (const drift of [0, 0.5, 1]) {
                    const tones = familyParts(family, size, drift).filter((p) => p.kind === 'tone');
                    const first = tones[0];
                    expect(first.from / SIGNATURE[family]).toBeGreaterThanOrEqual(1 - DRIFT - 1e-9);
                    expect(first.from / SIGNATURE[family]).toBeLessThanOrEqual(1 + DRIFT + 1e-9);
                }
            }
        }
    });

    it('grows with size: a bigger explosion is longer and louder', () => {
        const small = familyParts('explosion', 0.1);
        const large = familyParts('explosion', 1);
        expect(large[0].length).toBeGreaterThan(small[0].length);
        expect(large[0].level).toBeGreaterThan(small[0].level);
    });
});
