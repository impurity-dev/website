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

    it('lists every character used once, in order', () => {
        const chars = [...signCharacters()];
        expect(new Set(chars).size).toBe(chars.length);
        expect(chars).toEqual([...chars].sort());
        for (const sign of SIGNS) for (const c of sign.text) expect(chars).toContain(c);
    });
});
