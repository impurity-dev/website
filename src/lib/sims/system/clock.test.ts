import { describe, expect, it } from 'vitest';
import { compareStamps, type Stamp } from './clock';

const stamp = (wall: number, logical: number, node: string): Stamp => ({ wall, logical, node });

describe('compareStamps', () => {
    it('orders by wall time, then the logical counter, then the node', () => {
        const ordered = [stamp(1, 0, 'a'), stamp(1, 0, 'b'), stamp(1, 2, 'a'), stamp(2, 0, 'a')];

        expect([...ordered].reverse().sort(compareStamps)).toEqual(ordered);
    });

    it('calls equal stamps equal', () => {
        expect(compareStamps(stamp(3, 1, 'x'), stamp(3, 1, 'x'))).toBe(0);
    });
});
