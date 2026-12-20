import { describe, expect, it } from 'vitest';
import { arcSlots } from './place-slots';

describe('arcSlots', () => {
    it('makes as many slots as there are things, none for none', () => {
        expect(arcSlots(0)).toEqual([]);
        expect(arcSlots(7)).toHaveLength(7);
    });

    it('spreads them across the view, the first on the left (+z), the last on the right', () => {
        const slots = arcSlots(5);

        expect(slots[0].z).toBeGreaterThan(0);
        expect(slots.at(-1)!.z).toBeLessThan(0);
        for (let i = 1; i < slots.length; i++) expect(slots[i].z).toBeLessThan(slots[i - 1].z);
    });

    it('alternates a near row on the ground with a raised far one', () => {
        const slots = arcSlots(6);

        slots.forEach((s, i) => expect(s.base).toBe(i % 2 ? 7 : 0));
        expect(slots[1].x).toBeGreaterThan(slots[0].x);
    });

    it('stands a single one in the middle', () => {
        expect(arcSlots(1)[0].z).toBeCloseTo(0);
    });

    it('brings the ends forward a little, round the viewer', () => {
        const slots = arcSlots(5);

        expect(slots[0].x).toBeLessThan(slots[2].x);
    });
});
