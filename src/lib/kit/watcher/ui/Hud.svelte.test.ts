import { flushSync } from 'svelte';
import { writable } from 'svelte/store';
import { describe, expect, it, vi } from 'vitest';
import { screens } from '#lib/_test/mount';
import { Settings } from '#lib/core/runtime/settings';
import { EventBus } from '#lib/core/messaging/bus';
import { RULES } from '#lib/kit/watcher/hunt/rules';
import type { WatcherEvents } from '#lib/kit/watcher/messages';
import type { WatcherSnapshot } from '#lib/kit/watcher/watcher';

const snap = (over: Partial<WatcherSnapshot> = {}): WatcherSnapshot => ({
    phase: 'dormant',
    kind: undefined,
    appearance: 0,
    integrity: 100,
    encounter: undefined,
    traced: false,
    ghost: false,
    ...over
});
const store = writable(snap());
vi.mock('#lib/core/lifecycle/scope-context', () => ({ getScope: () => ({ get: () => store }) }));
const { default: Hud } = await import('./Hud.svelte');

const { show } = screens();
const mountHud = (over: Partial<WatcherSnapshot> = {}) => {
    store.set(snap(over));
    const events = new EventBus<WatcherEvents>();
    const target = show(Hud, { alias: 'ghost-7', events, settings: new Settings({ matches: () => false }) });
    return { target, events };
};
const status = (target: HTMLElement) => target.querySelector('.hud')!.className;
const spoken = (target: HTMLElement) => target.querySelector('.spoken')!.textContent;

describe('Hud', () => {
    it('shows the alias, the word for how hidden you are, and the trace risk', () => {
        const { target } = mountHud();

        expect(target.querySelector('.alias')!.textContent).toContain('ghost-7');
        expect(spoken(target)).toBe('HIDDEN');
        expect(target.querySelector('.risk')!.textContent).toBe('TRACE RISK: LOW');
        expect(target.querySelector('.hud')!.getAttribute('aria-label')).toBe('identity status');
    });

    it('goes through its states as it closes in, each with its own marks on the face', () => {
        expect(status(mountHud({ phase: 'stirring' }).target)).toContain('noticed');
        const scanning = mountHud({ phase: 'searching' }).target;
        expect(status(scanning)).toContain('scanning');
        expect(scanning.querySelector('.reticle')).not.toBeNull();
        expect(scanning.querySelector('.watching')).not.toBeNull();
        const exposed = mountHud({ phase: 'locked' }).target;
        expect(spoken(exposed)).toBe('IT SEES YOU');
        expect(exposed.querySelectorAll('.torn')).toHaveLength(2);
        expect(exposed.querySelector('.reticle')).not.toBeNull();
    });

    it('is struck through and flat when traced, and calm and unmarked when hidden', () => {
        const traced = mountHud({ traced: true }).target;
        expect(spoken(traced)).toBe('TRACED');
        expect(traced.querySelector('.strike')).not.toBeNull();
        expect(traced.querySelector('.vitals path')!.getAttribute('d')).toBe('M0 8H150');
        const calm = mountHud().target;

        expect(calm.querySelector('.reticle, .watching, .strike, .torn')).toBeNull();
        expect(calm.querySelector('.vitals path')!.getAttribute('d')).toContain('L9 8');
    });

    it('says ghost when ghosting, and warns when one more miss traces you', () => {
        expect(spoken(mountHud({ ghost: true }).target)).toBe('GHOST');
        const weak = mountHud({ integrity: RULES.damage }).target;

        expect(spoken(weak)).toBe('WEAK SIGNAL');
        expect(status(weak)).toContain('critical');
    });

    it('scrambles a new word and settles it, only the real one spoken', () => {
        vi.useFakeTimers();
        const { target } = mountHud({ phase: 'searching' });
        const word = () => target.querySelector('.state')!.textContent;
        vi.advanceTimersByTime(100);
        flushSync();
        const mid = word();
        vi.advanceTimersByTime(1000);
        flushSync();

        expect(mid).not.toBe('BEING WATCHED');
        expect(word()).toBe('BEING WATCHED');
        expect(spoken(target)).toBe('BEING WATCHED');
    });

    it('flashes the damage when it sees you, and the reward when you slip it', () => {
        const { target, events } = mountHud();
        expect(target.querySelector('.pulse')).toBeNull();
        events.emit('watcher.acted', { what: 'seen' } as never);
        flushSync();
        expect(target.querySelector('.pulse.hit')!.textContent!.trim()).toBe(`-${RULES.damage}`);
        events.emit('watcher.acted', { what: 'evaded' } as never);
        flushSync();

        expect(target.querySelector('.pulse.gain')!.textContent!.trim()).toBe(`+${RULES.reward}`);
        events.emit('watcher.acted', { what: 'stirring' } as never);
        flushSync();
        expect(target.querySelector('.pulse.gain')).not.toBeNull();
    });
});
