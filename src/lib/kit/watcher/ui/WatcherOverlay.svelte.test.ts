import { flushSync } from 'svelte';
import { writable } from 'svelte/store';
import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '#lib/core/messaging/bus';
import { screens } from '#lib/_test/mount';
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
const { default: WatcherOverlay } = await import('./WatcherOverlay.svelte');

const { show } = screens();
const mount = () => {
    const events = new EventBus<WatcherEvents>();
    const target = show(WatcherOverlay, { events });
    return { target, events };
};
const set = (over: Partial<WatcherSnapshot>) => {
    store.set(snap(over));
    flushSync();
};

describe('WatcherOverlay', () => {
    it('is calm and says nothing while it is dormant', () => {
        set({});
        const { target } = mount();

        expect(target.querySelector('.presence')!.className).toContain('calm');
        expect(target.querySelector('.warning')).toBeNull();
    });

    it('warns as it stirs and as it searches, the wash growing with it', () => {
        set({ phase: 'stirring' });
        const { target } = mount();
        expect(target.querySelector('.warning')!.textContent).toContain('something is stirring');
        set({ phase: 'searching' });

        expect(target.querySelector('.warning')!.textContent).toContain('it is looking');
        expect(target.querySelector('.presence')!.className).toContain('searching');
    });

    it('is at its worst when it has you: a challenge, a lock or a trace', () => {
        set({ phase: 'locked' });
        const { target } = mount();
        expect(target.querySelector('.presence')!.className).toContain('caught');
        set({ traced: true });

        expect(target.querySelector('[role="alert"]')!.textContent).toContain('TRACED');
    });

    it('washes red each time it sees you or scares you, and for no other act', () => {
        set({});
        const { target, events } = mount();
        events.emit('watcher.acted', { what: 'stirring' } as never);
        flushSync();
        expect(target.querySelector('.seen')).toBeNull();
        events.emit('watcher.acted', { what: 'seen' } as never);
        flushSync();
        expect(target.querySelector('.seen')).not.toBeNull();
        events.emit('watcher.acted', { what: 'scare' } as never);
        flushSync();

        expect(target.querySelectorAll('.seen')).toHaveLength(1);
    });
});
