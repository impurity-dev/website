import { describe, expect, it } from 'vitest';
import { at } from '#lib/environment/control/transform';
import { HologramSheet } from './hologram-sheet';

describe('HologramSheet', () => {
    it('is the hologram a renderer reads, where it is put and in the colour it is given', () => {
        const sheet = new HologramSheet({ facing: [-1, 0], wide: 7, high: 12, tint: [1, 0, 0] });
        sheet.place(at([4, 5, 6]));

        expect(sheet.hologram()).toEqual({ at: [4, 5, 6], facing: [-1, 0], wide: 7, high: 12, tint: [1, 0, 0] });

        sheet.tint([0, 1, 0]);

        expect(sheet.hologram().tint).toEqual([0, 1, 0]);
    });
});
