import { describe, expect, it } from 'vitest';
import { morseUnits, readMorse } from './morse';

describe('morse', () => {
    it('keys a dot as one unit on and a dash as three, one off between marks', () => {
        expect(morseUnits('e')).toEqual([true]);
        expect(morseUnits('t')).toEqual([true, true, true]);
        expect(morseUnits('a')).toEqual([true, false, true, true, true]);
    });

    it('leaves three off between letters and seven between words, none at the end', () => {
        expect(morseUnits('ee')).toEqual([true, false, false, false, true]);
        expect(morseUnits('e e')).toEqual([true, ...Array(7).fill(false), true]);
    });

    it('reads back what it wrote, in either case', () => {
        for (const text of ['SOS', 'hello world', 'FOUR 9 NINES']) expect(readMorse(morseUnits(text))).toBe(text.toUpperCase());
    });

    it('refuses a character it has no code for', () => {
        expect(() => morseUnits('a?')).toThrow('no code for ?');
    });
});
