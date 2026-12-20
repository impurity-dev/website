import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { screens } from '#lib/_test/mount';
import { Settings } from '#lib/core/runtime/settings';
import Face from './Face.svelte';

const { show } = screens();
const settings = (reduced = false) => new Settings({ matches: () => reduced });

describe('Face', () => {
    it('is a drawn head with two eyes, two brows and a mouth, named for its emotion', () => {
        const svg = show(Face, { settings: settings(), emotion: 'calm' }).querySelector('svg')!;

        expect(svg.getAttribute('class')).toContain('calm');
        expect(svg.querySelectorAll('.eye')).toHaveLength(2);
        expect(svg.querySelectorAll('.brow')).toHaveLength(2);
        expect(svg.querySelector('.mouth')).not.toBeNull();
    });

    it('draws each emotion’s mouth differently', () => {
        const mouth = (emotion: string) => show(Face, { settings: settings(), emotion }).querySelector('.mouth')!.getAttribute('d');

        expect(mouth('calm')).not.toBe(mouth('angry'));
    });

    it('marks it as talking', () => {
        expect(show(Face, { settings: settings(), talking: true }).querySelector('svg')!.getAttribute('class')).toContain('talking');
    });

    it('keeps no timer running and holds still under reduced motion, and animates otherwise', () => {
        vi.useFakeTimers();
        const run = (reduced: boolean) => {
            const target = show(Face, { settings: settings(reduced), emotion: 'alarmed' });
            const before = target.querySelector('svg')!.outerHTML;
            vi.advanceTimersByTime(3000);
            flushSync();
            return { before, after: target.querySelector('svg')!.outerHTML };
        };
        const still = run(true);

        expect(still.after).toBe(still.before);
        const moving = run(false);
        expect(moving.after).not.toBe(moving.before);
    });
});
