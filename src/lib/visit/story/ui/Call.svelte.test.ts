import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flatContext, press, screens } from '#lib/_test/mount';
import { Settings } from '#lib/core/runtime/settings';
import type { CallSnapshot } from '#lib/visit/story/script/transmission';
import Call from './Call.svelte';

const { show } = screens();
const settings = new Settings({ matches: () => true });

beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => flatContext()) as never);
    vi.stubGlobal('ImageData', class {});
});

const call = (over: Partial<CallSnapshot> = {}, line: Partial<CallSnapshot['line']> = {}): CallSnapshot => ({
    id: 1,
    state: 'talking',
    line: { who: 'vesper', text: 'Run down the awnings now.', serial: 1, ...line },
    typed: 10,
    left: undefined,
    hold: 4,
    ...over
});
const mountCall = (snapshot: CallSnapshot, ways: string[] = []) => {
    const ondismiss = vi.fn();
    return { target: show(Call, { call: snapshot, settings, ways, ondismiss }), ondismiss };
};

describe('Call', () => {
    it('names who is calling and their role, in their colour, with the state as a class', () => {
        const { target } = mountCall(call());

        expect(target.querySelector('aside')!.className).toContain('vesper');
        expect(target.querySelector('aside')!.className).toContain('talking');
        expect(target.querySelector('.head b')!.textContent).toBe('VESPER');
        expect(target.querySelector('aside')!.getAttribute('aria-label')).toBe('crew channel');
    });

    it('reads out the whole line to a screen reader, and shows only what is typed, the rest unseen', () => {
        const { target } = mountCall(call({ typed: 4 }));

        expect(target.querySelector('.spoken')!.textContent).toBe('VESPER: Run down the awnings now.');
        expect(target.querySelector('.words')!.getAttribute('aria-hidden')).toBe('true');
        expect(target.querySelector('.rest')!.textContent!.trim()).toBe('down the awnings now.');
    });

    it('picks out the ways of the chase named in what is said', () => {
        const { target } = mountCall(call({ typed: 25 }), ['awnings']);

        expect(target.querySelector('.way')!.textContent!.trim()).toBe('awnings');
    });

    it('says INCOMING while it buzzes in, and has a caret until the line is held', () => {
        const incoming = mountCall(call({ state: 'incoming', typed: 0 })).target;
        expect(incoming.querySelector('.banner')!.textContent).toBe('INCOMING');
        expect(incoming.querySelector('.caret')).not.toBeNull();
        const held = mountCall(call({ state: 'lingering', typed: 25, left: 2 })).target;

        expect(held.querySelector('.caret')).toBeNull();
        expect(held.querySelector('.more')).not.toBeNull();
        expect(held.querySelector('.clock')).not.toBeNull();
    });

    it('lets a tip be put away, but not a beat’s words', () => {
        const tip = mountCall(call());
        press(tip.target.querySelector('.head button'));
        expect(tip.ondismiss).toHaveBeenCalledOnce();

        expect(mountCall(call({}, { beat: 'ride' })).target.querySelector('.head button')).toBeNull();
    });

    it('is a stranger before they are met: no name, an unknown caller', () => {
        const { target } = mountCall(call({}, { who: 'vesper', beat: 'ride' }));

        expect(target.querySelector('.head b')!.textContent).toBe('???');
        expect(target.querySelector('.role')!.textContent).toBe('unknown caller');
    });
});
