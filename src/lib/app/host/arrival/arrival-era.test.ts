import { describe, expect, it } from 'vitest';
import { BEATS } from '#lib/visit/story';
import { eraAt } from './arrival-era';

describe('which city stands', () => {
    it('is the metropolis from the train to the fall, then the necropolis from the safehouse on', () => {
        const first = BEATS.findIndex((b) => b.place === 'safehouse');
        for (const [i, beat] of BEATS.entries()) expect(eraAt(beat.id), beat.id).toBe(i < first ? 'metropolis' : 'necropolis');
    });

    it('is the necropolis when the opening is not running', () => {
        expect(eraAt(undefined)).toBe('necropolis');
    });
});
