import { describe, expect, it } from 'vitest';
import { Outages } from './outages';

describe('Outages', () => {
    it('takes one down for its seconds, once, and brings it back', () => {
        const outages = new Outages({ count: 3, seconds: 10 });

        expect(outages.kill(1)).toBe(true);
        expect(outages.kill(1)).toBe(false);
        expect(outages.remaining(1)).toBe(10);
        outages.tick(4);
        expect(outages.remaining(1)).toBe(6);
        outages.tick(60);
        expect(outages.remaining(1)).toBe(0);
        expect(outages.kill(1)).toBe(true);
    });

    it('refuses what is not there', () => {
        const outages = new Outages({ count: 2, seconds: 5 });

        expect(outages.kill(9)).toBe(false);
        expect(outages.remaining(9)).toBe(0);
    });

    it('marks the ones that are down, a bit each', () => {
        const outages = new Outages({ count: 4, seconds: 5 });
        outages.kill(0);
        outages.kill(3);

        expect(outages.mask).toBe(0b1001);
        expect(outages.status()).toEqual([5, 0, 0, 5]);
    });
});
