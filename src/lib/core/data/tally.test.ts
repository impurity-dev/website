import { describe, expect, it } from 'vitest';
import { Tally } from './tally';

describe('Tally', () => {
    it('is 0 until set, or the fallback given', () => {
        const t = new Tally();
        expect(t.get('a')).toBe(0);
        expect(t.get('a', -1)).toBe(-1);
        expect(t.has('a')).toBe(false);
    });

    it('adds and sets', () => {
        const t = new Tally();
        expect(t.add('a')).toBe(1);
        expect(t.add('a', 4)).toBe(5);
        t.set('b', 2);
        expect([...t]).toEqual([
            ['a', 5],
            ['b', 2]
        ]);
    });

    it('eases a fraction of the gap toward its target and reaches it in the end', () => {
        const t = new Tally();
        expect(t.ease('a', 10, 0.5)).toBe(5);
        expect(t.ease('a', 10, 0.5)).toBe(7.5);
        for (let i = 0; i < 60; i++) t.ease('a', 10, 0.5);
        expect(t.get('a')).toBeCloseTo(10, 9);
        expect(t.ease('a', 0, 1)).toBe(0);
    });

    it('decays every name and drops those that run out', () => {
        const t = new Tally();
        t.set('a', 1);
        t.set('b', 3);
        t.decay(1);
        expect([...t]).toEqual([['b', 2]]);
        t.clear();
        expect(t.size).toBe(0);
    });
});
