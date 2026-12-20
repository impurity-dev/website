import { describe, expect, it } from 'vitest';
import { screenMatrices, type Screen } from './screens';

const screen = (shows: Screen['shows']): Screen => ({ at: [1, 2, 3], facing: [0, 2], wide: 4, high: 3, shows, seed: 0.5 });

describe('screenMatrices', () => {
    it('lays a screen out across its facing, normalised', () => {
        const out = screenMatrices([screen('talker')]);

        expect([out[0], out[1]]).toEqual([0, 0]);
        expect(out[2]).toBeCloseTo(0.05);
        expect(out[8]).toBe(-4);
        expect([out[12], out[13], out[14], out[15]]).toEqual([1, 2, 3, 1]);
    });

    it('draws a screen that is off as nothing', () => {
        const out = screenMatrices([screen('talker')], [{ on: 0, look: 0, anger: 0 }]);

        expect(out.every((n) => n === 0)).toBe(true);
    });

    it('opens an eye only as it begins to look, and marks it past 1', () => {
        const shut = screenMatrices([screen('eye')], [{ on: 1, look: 0, anger: 0 }]);
        const open = screenMatrices([screen('eye')], [{ on: 1, look: 1, anger: 0.2 }]);

        expect(shut.every((n) => n === 0)).toBe(true);
        expect(open[3]).toBe(1.5);
        expect(open[9]).toBe(0);
        expect(open[11]).toBeCloseTo(0.2);
    });
});
