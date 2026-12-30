import { describe, expect, it } from 'vitest';
import { at } from '#lib/environment/control/transform';
import { HologramSheet } from './hologram-sheet';

describe('HologramSheet', () => {
    it('is the hologram a renderer reads, where it is put, turned to its facing and sized, in the colour it is given', () => {
        const sheet = new HologramSheet({ facing: [-1, 0], wide: 7, high: 12, tint: [1, 0, 0] });
        sheet.place(at([4, 5, 6]));
        const h = sheet.hologram();

        expect(sheet.transform.position).toEqual([4, 5, 6]);
        expect(h.at).toEqual([4, 5, 6]);
        expect([h.wide, h.high]).toEqual([7, 12]);
        expect(h.transform.rotation[1]).toBeCloseTo(-Math.PI / 2);

        sheet.tint([0, 1, 0]);

        expect(sheet.hologram()).toBe(h);
        expect(h.tint).toEqual([0, 1, 0]);
        expect(h.changed).toBe(true);
    });
});
