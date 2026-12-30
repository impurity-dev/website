import { describe, expect, it, vi } from 'vitest';
import { press, screens } from '#lib/_test/mount';
import { BrowserService } from '#lib/core/runtime/browser-service';

const browserService = new BrowserService();
const print = vi.spyOn(browserService, 'print').mockImplementation(() => {});
vi.mock('#lib/core/runtime/browser-context', () => ({ getBrowser: () => browserService }));
const { default: ResumeNav } = await import('./ResumeNav.svelte');

const { show } = screens();
const SECTIONS = [
    { id: 'cluster', title: 'lab' },
    { id: 'experience', title: 'experience' }
];
const nav = (over: Record<string, unknown> = {}) => {
    const hackIn = vi.fn();
    return { target: show(ResumeNav, { user: 'tyler', sections: SECTIONS, primary: undefined, hackIn, ...over }), hackIn };
};

describe('ResumeNav', () => {
    it('names the shell’s prompt, and jumps to each section the page has', () => {
        const { target } = nav();

        expect(target.querySelector('.host')!.textContent).toBe('tyler@dossier:~$');
        expect([...target.querySelectorAll('.jumps a')].map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
            ['./lab', '#cluster'],
            ['./experience', '#experience']
        ]);
    });

    it('goes into the live system on the hack link, and prints on its button', () => {
        const { target, hackIn } = nav();
        press(target.querySelector('.hack'));
        press(target.querySelector('.actions button'));

        expect(hackIn).toHaveBeenCalledOnce();
        expect(print).toHaveBeenCalledOnce();
    });

    it('offers the owner’s first way of contact when there is one, and none when not', () => {
        expect(nav().target.querySelector('.solid')).toBeNull();
        const { target } = nav({ primary: { label: 'LinkedIn', value: 'x', href: 'https://example.com/me' } });

        expect(target.querySelector('.solid')!.textContent!.trim()).toBe('linkedin');
        expect(target.querySelector('.solid')!.getAttribute('href')).toBe('https://example.com/me');
    });
});
