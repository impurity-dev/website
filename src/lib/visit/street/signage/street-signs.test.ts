import { describe, expect, it } from 'vitest';
import { SIGN_IDS, SIGNS, signCharacters } from './street-signs';

describe('the street signs', () => {
    it('has signs, each with words', () => {
        expect(SIGNS.length).toBeGreaterThan(0);
        for (const sign of SIGNS) expect(sign.text.length).toBeGreaterThan(0);
    });

    it('has one sign for each id, and no other', () => {
        expect(SIGNS.map((s) => s.id).sort()).toEqual([...SIGN_IDS].sort());
    });

    it('has signs along the first stretch, no more than about a dozen units apart, so the wall is not bare', () => {
        const at = SIGNS.flatMap((s) => (s.hung && s.hung.s > 8 && s.hung.s < 62 && !s.on ? [s.hung.s] : [])).sort((a, b) => a - b);
        expect(at.length).toBeGreaterThanOrEqual(7);
        for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeLessThan(16);
    });

    it('lists every character used once, in order', () => {
        const chars = [...signCharacters()];
        expect(new Set(chars).size).toBe(chars.length);
        expect(chars).toEqual([...chars].sort());
        for (const sign of SIGNS) for (const c of sign.text) expect(chars).toContain(c);
    });
});
