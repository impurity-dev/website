import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { press, screens } from '#lib/_test/mount';
import MenuItems from './MenuItems.svelte';

const { show } = screens();

describe('MenuItems', () => {
    it('shows the volume as a percent, and off when muted', () => {
        expect(show(MenuItems, { volume: 0.4, muted: false, onvolume: vi.fn() }).textContent).toContain('sound 40%');
        expect(show(MenuItems, { volume: 0.4, muted: true, onvolume: vi.fn() }).textContent).toContain('sound off');
    });

    it('tells what the slider is moved to, as a share of one', () => {
        const onvolume = vi.fn();
        const target = show(MenuItems, { volume: 0.4, muted: false, onvolume });
        const slider = target.querySelector('input')!;
        slider.value = '75';
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        flushSync();

        expect(onvolume).toHaveBeenCalledWith(0.75);
    });

    it('points the way to the plain résumé', () => {
        expect(show(MenuItems, { volume: 1, muted: false, onvolume: vi.fn() }).querySelector('a')!.getAttribute('href')).toMatch(/resume$/);
    });

    it('offers the state map only where there is one, and opens it when pressed', () => {
        expect(show(MenuItems, { volume: 1, muted: false, onvolume: vi.fn() }).querySelector('button')).toBeNull();
        const onmap = vi.fn();
        press(show(MenuItems, { volume: 1, muted: false, onvolume: vi.fn(), onmap }).querySelector('button'));

        expect(onmap).toHaveBeenCalledOnce();
    });

    it('offers the message log only where it is given, and opens it when pressed', () => {
        expect(show(MenuItems, { volume: 1, muted: false, onvolume: vi.fn() }).textContent).not.toContain('Messages');
        const onmessages = vi.fn();
        const target = show(MenuItems, { volume: 1, muted: false, onvolume: vi.fn(), onmessages });
        press([...target.querySelectorAll('button')].find((b) => b.textContent === 'Messages'));

        expect(onmessages).toHaveBeenCalledOnce();
    });
});
