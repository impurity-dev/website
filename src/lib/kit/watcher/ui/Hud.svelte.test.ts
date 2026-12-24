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
const { default: source } = await import('./Hud.svelte?raw');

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

    it('keeps its frame the visor colour, and only the heartbeat and the word in the state colour', () => {
        // happy-dom applies no component styles: read the rules themselves
        const rule = (selector: string) => source.match(new RegExp(`\\n    ${selector.replace('.', '\\.')} \\{([^}]*)\\}`))![1];
        const hud = mountHud().target.querySelector<HTMLElement>('.hud')!;

        expect(hud.style.getPropertyValue('--tone')).toBe('#4cf28a');
        expect(rule('.hud')).toContain('--frame: var(--visor, #7ff6ff)');
        expect(rule('.hud')).toContain('color: var(--frame)');
        for (const frame of ['.shell', '.shell::before', '.shell::after', '.live']) expect(rule(frame)).not.toContain('--tone');
        expect(rule('.vitals')).toContain('stroke: var(--tone)');
        expect(rule('.state')).toContain('color: var(--tone)');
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

    it('flickers its warnings and spikes the pulse when startled, as hard as it is told, then settles', () => {
        vi.useFakeTimers();
        const { target, events } = mountHud();
        const hud = target.querySelector<HTMLElement>('.hud')!;
        expect(hud.classList.contains('startled')).toBe(false);
        events.emit('watcher.startled', { level: 3 });
        flushSync();
        expect(hud.classList.contains('startled')).toBe(true);
        expect(hud.style.getPropertyValue('--spike')).toBe('3');
        expect(target.querySelector('.risk')!.textContent).toContain('SPIKING');
        // its warnings go round while it lasts
        const said = new Set<string>();
        for (let i = 0; i < 12; i++) {
            vi.advanceTimersByTime(130);
            flushSync();
            said.add(spoken(target)!);
        }
        expect(said.size).toBeGreaterThan(2);
        for (const word of said) expect(['SOMETHING STIRS', 'BEING WATCHED', 'IT SEES YOU', 'WARNING']).toContain(word);
        // then it is itself again
        vi.advanceTimersByTime(3000);
        flushSync();
        expect(hud.classList.contains('startled')).toBe(false);
        expect(spoken(target)).toBe('HIDDEN');
        vi.useRealTimers();
    });

    it('lasts longer, and spikes harder, the harder it is startled', () => {
        vi.useFakeTimers();
        const { target, events } = mountHud();
        const hud = target.querySelector<HTMLElement>('.hud')!;
        events.emit('watcher.startled', { level: 1 });
        flushSync();
        expect(hud.style.getPropertyValue('--spike')).toBe('1');
        vi.advanceTimersByTime(1400);
        flushSync();
        expect(hud.classList.contains('startled')).toBe(false);
        events.emit('watcher.startled', { level: 3 });
        flushSync();
        vi.advanceTimersByTime(1400);
        flushSync();
        expect(hud.classList.contains('startled')).toBe(true);
        vi.useRealTimers();
    });
});
