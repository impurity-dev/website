import { describe, expect, it } from 'vitest';
import { Calls } from './calls';

describe('Calls', () => {
    it('keeps a question until it is answered, then forgets it', () => {
        const calls = new Calls<string>();
        calls.add('a', 'ask', 100);

        expect(calls.has('a')).toBe(true);
        expect(calls.get('a')).toBe('ask');
        expect(calls.take('a')).toBe('ask');
        expect(calls.has('a')).toBe(false);
        expect(calls.take('a')).toBeUndefined();
    });

    it('gives up on what has run out of time, and only that', () => {
        const calls = new Calls<string>();
        calls.add('late', 'x', 100);
        calls.add('later', 'y', 200);

        expect(calls.expired(150)).toEqual([['late', 'x']]);
        expect(calls.expired(150)).toEqual([]);
        expect(calls.size).toBe(1);
        expect(calls.expired(200)).toEqual([['later', 'y']]);
    });

    it('clears them all', () => {
        const calls = new Calls<number>();
        calls.add('a', 1, 1);
        calls.clear();

        expect(calls.size).toBe(0);
    });
});
