import { describe, expect, it } from 'vitest';
import { FIELD, fieldMatrices, shellMatrices } from './target-field';

describe('fieldMatrices', () => {
    it('sizes each volume round a person, sets it a little lower than the point aimed at, and tells which it is', () => {
        const m = fieldMatrices(
            [
                { at: [10, 5, 20], mode: 'scan' },
                { at: [1, 5, 2], mode: 'attack' }
            ],
            4
        );

        expect(m[0]).toBeCloseTo(FIELD.wide);
        expect(m[5]).toBeCloseTo(FIELD.high);
        expect(m[10]).toBeCloseTo(FIELD.wide);
        expect([m[12], m[13], m[14], m[15]]).toEqual([10, 5 - FIELD.lower, 20, 0]);
        expect(m[16 + 15]).toBe(1);
    });

    it('colours each in the tone it is given (a shot’s lock warms as it goes), and keeps no more than it has room for', () => {
        const m = fieldMatrices(
            [
                { at: [0, 0, 0], mode: 'scan' },
                { at: [0, 0, 0], mode: 'attack', tone: [1, 0.29, 0.29] },
                { at: [0, 0, 0], mode: 'scan' }
            ],
            2
        );

        expect(m[3]).toBeLessThan(m[11]);
        expect(m[16 + 3]).toBeGreaterThan(m[16 + 11]);
        expect(m.slice(32).every((v) => v === 0)).toBe(true);
    });
});

describe('shellMatrices', () => {
    it('gives each cube of a body the scan’s colour, leaves the cubes that are not there as they were, and does not touch the figure’s own', () => {
        const body = new Float32Array(32);
        body.set([1, 0, 0, 9, 0, 1, 0, 8, 0, 0, 1, 7, 5, 0, 5, 1], 0);
        const shell = shellMatrices(body, [0.1, 0.2, 0.3]);

        expect([shell[3], shell[7], shell[11], shell[15]]).toEqual([expect.closeTo(0.1), expect.closeTo(0.2), expect.closeTo(0.3), 0]);
        expect(shell.slice(16).every((v) => v === 0)).toBe(true);
        expect(body[3]).toBe(9);
    });
});
