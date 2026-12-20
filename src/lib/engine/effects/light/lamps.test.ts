import { describe, expect, it } from 'vitest';
import { LAMP_COUNT, packLamps } from './lamps';
import type { Spot } from './spotlights';

const lamp = (n: number): Spot => ({ at: [n, n + 1, n + 2], radius: n + 3, colour: [0.1, 0.2, 0.3] });

describe('packLamps', () => {
    it('packs place and reach, then colour, eight floats to a lamp', () => {
        const out = packLamps([lamp(1), lamp(2)]);

        expect([...out.slice(0, 8)]).toEqual([1, 2, 3, 4, expect.closeTo(0.1), expect.closeTo(0.2), expect.closeTo(0.3), 0]);
        expect(out[8]).toBe(2);
    });

    it('drops the lamps past the count and clears what it reuses', () => {
        const many = Array.from({ length: LAMP_COUNT + 4 }, (_, i) => lamp(i + 1));
        const out = packLamps(many);

        expect(out).toHaveLength(LAMP_COUNT * 8);
        expect(out[(LAMP_COUNT - 1) * 8]).toBe(LAMP_COUNT);
        packLamps([], out);
        expect(out.every((n) => n === 0)).toBe(true);
    });
});
