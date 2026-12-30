import { describe, expect, it } from 'vitest';
import { UNSEEDED, Dice, hashString, rng, seedOf } from './rng';

describe('rng', () => {
    it('gives the same numbers for the same seed', () => {
        expect([rng(5)(), rng(5)()]).toEqual([rng(5)(), rng(5)()]);
        expect(rng(5)()).not.toBe(rng(6)());
    });
    it('seedOf scales the seed and adds the salt', () => {
        expect(seedOf({ seed: 0.5 })).toBe(500000000);
        expect(seedOf({ seed: 0.5 }, 2)).toBe(500000002);
    });
    it('hashString is stable and tells names apart', () => {
        expect(hashString('a')).toBe(hashString('a'));
        expect(hashString('a')).not.toBe(hashString('b'));
        expect(hashString('')).toBe(2166136261);
    });
});

describe('Dice', () => {
    it('draws what rng(seed) draws, in order, and is detached from `this`', () => {
        const [dice, plain] = [new Dice({ seed: 7 }), rng(7)];
        const { next } = dice;
        expect([next(), dice.next(), next()]).toEqual([plain(), plain(), plain()]);
    });
    it('UNSEEDED draws between 0 and 1', () => {
        const draw = UNSEEDED.next();
        expect(draw).toBeGreaterThanOrEqual(0);
        expect(draw).toBeLessThan(1);
    });
});
