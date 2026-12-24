import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { press, screens } from '#lib/_test/mount';
import type { FeedEntry, WristSnapshot } from './deck';
import WristScreen from './WristScreen.svelte';

const { show } = screens();
const chat = (text: string, who = 'vesper'): FeedEntry => ({ kind: 'chat', serial: 1, who, name: who.toUpperCase(), text, tone: '#0f0' });
const deck = (state: WristSnapshot['state'], feed: FeedEntry[] = []): WristSnapshot => ({ state, feed });
const mountDeck = (snapshot: WristSnapshot, over: Record<string, unknown> = {}) => {
    const [onlook, onaway] = [vi.fn(), vi.fn()];
    const target = show(WristScreen, { deck: snapshot, at: 'translate(1px, 2px)', volume: 0.5, muted: false, onvolume: vi.fn(), onlook, onaway, ...over });
    return { target, onlook, onaway };
};

describe('WristScreen, lowered', () => {
    it('is a button on the arm that looks at the deck, with the last few lines', () => {
        const feed = Array.from({ length: 12 }, (_, i): FeedEntry => ({ kind: 'out', text: `line ${i}` }));
        const { target, onlook } = mountDeck(deck('lowered', feed));
        press(target.querySelector('.lowered'));

        expect(target.querySelectorAll('.lowered .feed p')).toHaveLength(9);
        expect(target.textContent).toContain('line 11');
        expect(target.textContent).not.toContain('line 0');
        expect(onlook).toHaveBeenCalledWith('talk');
    });

    it('runs the newest line of the system log along its band, or an idle status of its own', () => {
        const idle = mountDeck(deck('lowered')).target.querySelector('.ticker')!.textContent;
        const logged = mountDeck(
            deck('lowered', [
                { kind: 'out', text: 'ls' },
                { kind: 'system', text: 'HUD TONE AMBER · SOMETHING STIRS' }
            ])
        ).target;

        expect(idle).toContain('STANDING BY');
        expect(logged.querySelector('.ticker')!.textContent).toContain('HUD TONE AMBER');
        expect(logged.querySelector('.lowered .feed p.system')).not.toBeNull();
    });

    it('is not there where the glass is not, or the deck is dark', () => {
        expect(mountDeck(deck('lowered'), { at: undefined }).target.querySelector('.deck')).toBeNull();
        expect(mountDeck(deck('lowered'), { power: 'off' }).target.querySelector('.deck')).toBeNull();
    });

    it('is a link coming up while the deck boots', () => {
        const { target } = mountDeck(deck('lowered'), { power: 'booting' });

        expect(target.querySelector('.boot')!.textContent).toContain('link up');
        expect(target.querySelector('.lowered')).toBeNull();
    });
});

describe('WristScreen, raised', () => {
    it('shows the whole feed, each kind in its own way, or says it is standing by', () => {
        const empty = mountDeck(deck('talk')).target;
        expect(empty.textContent).toContain('Standing by');
        const { target } = mountDeck(deck('talk', [chat('hello'), { kind: 'input', text: 'ls' }, { kind: 'out', text: 'a b' }, { kind: 'error', text: 'no' }]));

        expect(target.querySelector('.chat')!.textContent).toContain('hello');
        expect(target.querySelector('.input')!.textContent).toBe('> ls');
        expect(target.querySelector('.out')!.textContent).toBe('a b');
        expect(target.querySelector('.error')!.textContent).toBe('no');
    });

    it('turns to the other page when its button is pressed, the current one marked', () => {
        const { target, onlook } = mountDeck(deck('talk'));
        const [talk, menu] = [...target.querySelectorAll('nav button')];

        expect(talk.getAttribute('aria-pressed')).toBe('true');
        expect(menu.getAttribute('aria-pressed')).toBe('false');
        press(menu);
        expect(onlook).toHaveBeenCalledWith('menu');
    });

    it('shows the menu on its page, and lowers on the cross or on Escape', () => {
        const { target, onaway } = mountDeck(deck('menu'));
        expect(target.querySelector('.menu input')).not.toBeNull();
        press(target.querySelector('[aria-label="look away"]'));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
        flushSync();

        expect(onaway).toHaveBeenCalledTimes(2);
    });

    it('does not lower on Escape when it is already lowered', () => {
        const { onaway } = mountDeck(deck('lowered'));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

        expect(onaway).not.toHaveBeenCalled();
    });

    it('goes red when the last thing said was by what has overrun him, or by the Watcher', () => {
        expect(mountDeck(deck('talk', [chat('x', 'overrun')])).target.querySelector('.deck')!.className).toContain('overrun');
        expect(mountDeck(deck('talk', [chat('x', 'watcher')])).target.querySelector('.deck')!.className).toContain('overrun');
        expect(mountDeck(deck('talk', [chat('x', 'vesper')])).target.querySelector('.deck')!.className).not.toContain('overrun');
    });

    it('floats loose, with no glass to sit on, when the world has none', () => {
        expect(mountDeck(deck('talk'), { at: undefined }).target.querySelector('.deck')!.className).toContain('loose');
    });
});
