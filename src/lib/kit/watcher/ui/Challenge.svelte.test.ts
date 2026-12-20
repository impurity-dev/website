import { describe, expect, it, vi } from 'vitest';
import { press, screens } from '#lib/_test/mount';
import type { Encounter } from '#lib/kit/watcher/watcher';
import Challenge from './Challenge.svelte';

const { show } = screens();
const encounter = (over: Partial<Encounter> = {}): Encounter => ({ source: 'eye', also: [], phrase: 'sudo hide', limit: 10, remaining: 4, lead: 0, ...over });

describe('Challenge', () => {
    it('says what to type, and how long is left of how long', () => {
        const target = show(Challenge, { encounter: encounter(), typed: '' });

        expect(target.querySelector('[role="alert"]')!.getAttribute('aria-label')).toBe('type sudo hide');
        expect(target.textContent).toContain('4.0s');
        expect(target.textContent).toContain('CAUGHT IN THE OPEN');
        expect(target.querySelector<HTMLElement>('.timer div')!.style.transform).toBe('scaleX(0.4)');
    });

    it('marks how much has been typed right, and none of it once it goes wrong', () => {
        const done = (typed: string) => show(Challenge, { encounter: encounter(), typed }).querySelector('.done')!.textContent;

        expect(done('sudo')).toBe('sudo');
        expect(done('SUDO  h')).toBe('sudo h');
        expect(done('sudx')).toBe('');
    });

    it('has no clock for what is not timed, and a different head for each source', () => {
        const calm = show(Challenge, { encounter: encounter({ limit: Infinity, source: 'drone' }), typed: '' });

        expect(calm.querySelector('.timer')).toBeNull();
        expect(calm.textContent).toContain('DRONE DIVING');
        expect(show(Challenge, { encounter: encounter({ source: 'trip' }), typed: '' }).textContent).toContain('TYPE TO HIDE');
    });

    it('offers buttons to answer without a keyboard, and sends the word pressed', () => {
        const onanswer = vi.fn();
        const target = show(Challenge, { encounter: encounter({ also: ['hide'] }), typed: '', onanswer });
        const words = [...target.querySelectorAll('.taps button')].map((b) => b.textContent);
        press(target.querySelectorAll('.taps button')[1]);

        expect(words).toEqual(['sudo hide', 'hide', 'ghost']);
        expect(onanswer).toHaveBeenCalledWith('hide');
        expect(target.textContent).toContain('or hide');
    });

    it('gives a trip no buttons: it is only ever challenged where there is a keyboard', () => {
        const target = show(Challenge, { encounter: encounter({ source: 'trip' }), typed: '', onanswer: vi.fn() });

        expect(target.querySelector('.taps')).toBeNull();
    });
});
