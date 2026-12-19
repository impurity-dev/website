import { describe, expect, it } from 'vitest';
import { CHALLENGES, normalise, RULES, shouldIntercept, timeLimit } from './rules';

describe('rules', () => {
    it('lets three quick failures from full health trace you, and no two of four', () => {
        expect(RULES.damage * 3).toBeGreaterThanOrEqual(RULES.maxIntegrity);
        expect(RULES.damage * 2).toBeLessThan(RULES.maxIntegrity);
    });

    it('has short, distinct challenges that normalise to themselves', () => {
        expect(new Set(CHALLENGES).size).toBe(CHALLENGES.length);
        for (const phrase of CHALLENGES) {
            expect(phrase.length).toBeLessThan(20);
            expect(normalise(phrase)).toBe(phrase);
        }
    });

    it('gives longer phrases more time', () => {
        expect(timeLimit('abcdef')).toBeGreaterThan(timeLimit('abc'));
        expect(timeLimit('')).toBe(RULES.timeBase);
    });

    it('forgives case and spacing, nothing else', () => {
        expect(normalise('  KILL   -9  trace ')).toBe('kill -9 trace');
        expect(normalise('kill-9')).not.toBe(normalise('kill -9'));
    });

    it('never intercepts the first trip, always after a run of misses, otherwise by chance', () => {
        expect(shouldIntercept(0, () => 0)).toBe(false);
        expect(shouldIntercept(RULES.guaranteeEvery - 1, () => 0.99)).toBe(true);
        expect(shouldIntercept(1, () => RULES.interceptChance - 0.01)).toBe(true);
        expect(shouldIntercept(1, () => RULES.interceptChance + 0.01)).toBe(false);
    });
});
