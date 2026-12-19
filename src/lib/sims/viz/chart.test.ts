import { describe, expect, it } from 'vitest';
import { sparkline } from './chart';

describe('sparkline', () => {
    it('is nothing for no values', () => {
        expect(sparkline([], 10, 5)).toBe('');
    });

    it('starts with a move and draws the rest as lines, newest at the right edge', () => {
        const path = sparkline([1, 2, 3], 10, 3);

        expect(path.startsWith('M')).toBe(true);
        expect(path.match(/L/g)).toHaveLength(2);
        expect(path.endsWith(`${(28 - (3 / 10) * 26).toFixed(1)}`)).toBe(true);
        expect(path).toContain('100.0');
    });

    it('draws a higher value higher up, capped at the top', () => {
        const y = (v: number) => Number(sparkline([v], 10, 1).split(' ')[1]);

        expect(y(8)).toBeLessThan(y(2));
        expect(y(50)).toBe(y(10));
    });
});
