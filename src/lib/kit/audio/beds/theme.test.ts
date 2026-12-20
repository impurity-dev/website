import { describe, expect, it } from 'vitest';
import { barIn, MODES, MOTIF, themeAt } from './theme';

describe('theme', () => {
    it('has seven degrees in every mode, rising within an octave, a darker mode flattening some', () => {
        for (const mode of Object.values(MODES)) {
            expect(mode).toHaveLength(7);
            expect([...mode].sort((a, b) => a - b)).toEqual([...mode]);
            expect(mode[6]).toBeLessThan(12);
        }
        expect(MODES.minor[2]).toBeLessThan(MODES.major[2]);
    });

    it('is four bars of eight eighths, opening on a leap of a fifth', () => {
        expect(MOTIF).toHaveLength(32);
        expect(MOTIF[0]).toBe(0);
        expect(MOTIF[2]).toBe(4);
    });

    it('builds a triad over each bar, the bass two octaves under its root, and wraps after four', () => {
        const { root, chord } = barIn('minor', 0);

        expect(chord).toHaveLength(3);
        expect(root).toBe(chord[0] - 24);
        expect(barIn('minor', 4)).toEqual(barIn('minor', 0));
        expect(barIn('minor', 1)).not.toEqual(barIn('minor', 0));
    });

    it('starts the tune on its first step, nothing between eighths, and holds a rest into the note before', () => {
        expect(themeAt('minor', 0)).toMatchObject({ note: 69 });
        expect(themeAt('minor', 1)).toBeUndefined();
        const held = themeAt('minor', 2 * 2)!;
        expect(held.steps).toBeGreaterThanOrEqual(2);
    });

    it('stretches its eighths, and loops', () => {
        expect(themeAt('minor', 2, 2)).toBeUndefined();
        expect(themeAt('minor', 4, 2)).toEqual(themeAt('minor', 2));
        expect(themeAt('minor', 64)).toEqual(themeAt('minor', 0));
    });
});
