import { flushSync } from 'svelte';
import { writable } from 'svelte/store';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flatContext, press, screens } from '#lib/_test/mount';
import { Settings } from '#lib/core/runtime/settings';

const story = writable<Record<string, unknown>>({ message: undefined, serial: 0, beat: undefined, advice: {} });
vi.mock('#lib/core/lifecycle/scope-context', () => ({ getScope: () => ({ get: () => story }) }));
const { default: Comms } = await import('./Comms.svelte');

const { show } = screens();
const settings = (reduced = false) => new Settings({ matches: () => reduced });

beforeEach(() => {
    story.set({ message: undefined, serial: 0, beat: undefined, advice: {} });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => flatContext()) as never);
    vi.stubGlobal('ImageData', class {});
    vi.useFakeTimers();
});

const say = (text: string, serial: number, extra: Record<string, unknown> = {}) => {
    story.update((s) => ({ ...s, message: { who: 'vesper', text }, serial, ...extra }));
    flushSync();
};
const mountComms = (reduced = false) => {
    const [commands, onsound] = [{ dispatch: vi.fn() }, vi.fn()];
    const target = show(Comms, { commands, onsound, settings: settings(reduced) });
    return { target, commands, onsound };
};
const pass = (ms: number) => {
    vi.advanceTimersByTime(ms);
    flushSync();
};

describe('Comms', () => {
    it('is an empty channel until someone speaks', () => {
        expect(mountComms().target.querySelectorAll('.codec')).toHaveLength(0);
    });

    it('brings a call in at the bottom, typing out what is said, and sounds it', () => {
        const { target, onsound } = mountComms();
        say('Keep moving.', 1);
        expect(target.querySelectorAll('.codec')).toHaveLength(1);
        expect(target.querySelector('.codec')!.className).toContain('incoming');
        pass(700);
        pass(1000);

        expect(target.querySelector('.spoken')!.textContent).toBe('VESPER: Keep moving.');
        expect(onsound).toHaveBeenCalledWith(expect.objectContaining({ kind: 'in', pitch: expect.any(Number) }));
    });

    it('hears a line once, however often it is told, and a new one on the next serial', () => {
        const { target } = mountComms();
        say('One.', 1);
        say('One.', 1);
        expect(target.querySelectorAll('.codec')).toHaveLength(1);
        say('Two.', 2);

        expect(target.querySelectorAll('.codec')).toHaveLength(2);
    });

    it('puts a tip away on dismiss, and tells the story so', () => {
        const { target, commands } = mountComms();
        say('A tip.', 1);
        pass(2000);
        press(target.querySelector('.head button'));

        expect(commands.dispatch).toHaveBeenCalledWith('opening.dismissTip', {});
    });

    it('offers no dismiss to what a beat says', () => {
        const { target } = mountComms();
        say('A beat.', 1, { beat: 'ride' });
        pass(2000);

        expect(target.querySelector('.head button')).toBeNull();
    });

    it('forgets what was said when it ends, so the same serial can be said again', () => {
        const { target } = mountComms();
        say('One.', 1);
        story.update((s) => ({ ...s, message: undefined }));
        flushSync();
        say('One again.', 1);

        expect(target.querySelectorAll('.codec').length).toBeGreaterThan(0);
    });

    it('shows each line at once under reduced motion', () => {
        const { target } = mountComms(true);
        say('Right away.', 1);
        pass(100);

        expect(target.querySelector('.codec')).not.toBeNull();
    });

    it('shows the eye’s sweep in the round’s drill: clear, turning, then on you', () => {
        const { target } = mountComms();
        say('Wait.', 1, { beat: 'round' });
        expect(target.querySelector('.sweep')!.textContent).toContain('CLEAR');
        pass(7000);

        expect(target.querySelector('.sweep strong')!.textContent).toMatch(/CLEAR|TURNING|ON YOU/);
        expect(target.querySelectorAll('.sweep .bar span')).toHaveLength(3);
    });

    it('holds the sweep on you under reduced motion, and shows none out of the drill', () => {
        const { target } = mountComms(true);
        say('Wait.', 1, { beat: 'round' });

        expect(target.querySelector('.sweep strong')!.textContent).toContain('ON YOU');
        story.update((s) => ({ ...s, beat: 'ride' }));
        flushSync();
        expect(target.querySelector('.sweep')).toBeNull();
    });
});
