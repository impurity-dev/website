import { describe, expect, it } from 'vitest';
import { screens } from '#lib/_test/mount';
import Pocket from './Pocket.svelte';

const { show } = screens();

describe('Pocket', () => {
    it('lights a lamp for each lesson done, of how many there are, and counts the tickets', () => {
        const target = show(Pocket, { tickets: 4, learned: 2, of: 5, carried: [] });

        expect(target.querySelectorAll('.lamps i')).toHaveLength(5);
        expect(target.querySelectorAll('.lamps i.lit')).toHaveLength(2);
        expect(target.querySelector('.lamps')!.getAttribute('aria-label')).toBe('2 of 5');
        expect(target.querySelector('b')!.textContent).toBe('4');
    });

    it('lists what is carried, and nothing when nothing is', () => {
        expect(show(Pocket, { tickets: 0, learned: 0, of: 3, carried: ['token', 'globe'] }).querySelector('.carried')!.textContent).toBe('token · globe');
        expect(show(Pocket, { tickets: 0, learned: 0, of: 3, carried: [] }).querySelector('.carried')).toBeNull();
    });
});
