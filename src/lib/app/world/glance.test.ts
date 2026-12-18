import { describe, expect, it } from 'vitest';
import { GLANCE_BACK, glanceAt } from './glance';

describe('a look back', () => {
    it('waits, comes round, goes back and is over', () => {
        const { after, round, held, back, amount } = GLANCE_BACK;
        expect(glanceAt(0)).toBe(0);
        expect(glanceAt(after + round + held / 2)).toBeCloseTo(amount);
        expect(glanceAt(after + round + held + back - 0.01)).toBeLessThan(0.1);
        expect(glanceAt(after + round + held + back)).toBeUndefined();
    });
});
