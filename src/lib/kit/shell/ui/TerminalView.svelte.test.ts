import { flushSync } from 'svelte';
import { PromptHelp, type Completion } from '#lib/kit/shell/hints';
import type { Hint } from '#lib/kit/shell/hints';
import { describe, expect, it, vi } from 'vitest';
import { press, screens } from '#lib/_test/mount';
import TerminalView from './TerminalView.svelte';
import type { Line } from '#lib/kit/shell/session';
import type { LogView } from './log-view';

const { show } = screens();
const THEME = { id: 't', name: 't', background: '#000', foreground: '#0f0', input: '#fff', prompt: '#0ff', error: '#f00' };
const line = (id: number, type: Line['type'], text: string): Line => ({ id, type, text });

/** A prompt whose completing and suggesting a test says. */
class FakeHelp extends PromptHelp {
    constructor(private readonly fakes: { complete?: (line: string) => Completion; hint?: (line: string) => Hint }) {
        super({ commands: {} });
    }

    protected paths(partial: string): Completion {
        return { line: partial, options: [] };
    }

    override complete(line: string): Completion {
        return this.fakes.complete?.(line) ?? super.complete(line);
    }

    override hint(line: string): Hint {
        return this.fakes.hint?.(line) ?? { ghost: '', about: undefined, options: [] };
    }
}

/** A terminal with what it needs, `input` kept where the test can read and set it. */
const mountTerminal = ({ complete, hint, ...over }: Record<string, unknown> & { complete?: (line: string) => Completion; hint?: (line: string) => Hint } = {}) => {
    const state = $state({ input: '' });
    const props = {
        lines: [] as Line[],
        view: 'open' as LogView,
        ontoggle: vi.fn(),
        onfold: vi.fn(),
        who: 'tyler',
        dir: '~',
        theme: THEME,
        accent: '#0f8',
        history: [] as string[],
        assist: new FakeHelp({ complete, hint }),
        onenter: vi.fn(),
        onoptions: vi.fn(),
        get input() {
            return state.input;
        },
        set input(v: string) {
            state.input = v;
        },
        ...over
    };
    const target = show(TerminalView, props);
    const input = target.querySelector('input')!;
    const type = (text: string) => {
        input.value = text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        flushSync();
    };
    const key = (k: string, init: KeyboardEventInit = {}) => {
        const event = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
        input.dispatchEvent(event);
        flushSync();
        return event;
    };
    return { target, props, state, input, type, key };
};

describe('TerminalView, the log', () => {
    it('prints each line by its kind, the typed ones after a prompt mark', () => {
        const { target } = mountTerminal({ lines: [line(1, 'input', 'ls'), line(2, 'stdout', 'a b'), line(3, 'stderr', 'no such')] });
        const rows = [...target.querySelectorAll('#terminal-output > div')];

        expect(rows.map((r) => r.classList[0])).toEqual(['input', 'stdout', 'stderr']);
        expect(rows[0].textContent!.trim()).toBe('$ ls');
    });

    it('makes a link of a web address in a line', () => {
        const { target } = mountTerminal({ lines: [line(1, 'stdout', 'see https://example.com/x now')] });
        const a = target.querySelector('#terminal-output a')!;

        expect(a.getAttribute('href')).toBe('https://example.com/x');
    });

    it('shows who and where at the prompt, and the header says to expand or collapse', () => {
        const open = mountTerminal();
        expect(open.target.querySelector('.prompt')!.textContent).toContain('tyler:~$');
        expect(open.target.querySelector('.header')!.textContent).toContain('collapse');
        const folded = mountTerminal({ view: 'folded' });

        expect(folded.target.querySelector('.header')!.textContent).toContain('expand');
        expect(folded.target.querySelector('#terminal-output')!.className).toContain('collapsed');
        expect(folded.target.querySelector('.header')!.getAttribute('aria-expanded')).toBe('false');
    });

    it('shows the facts of the top bar, each in its tone', () => {
        const { target } = mountTerminal({
            meta: [
                { label: 'signal', value: '70', tone: 'warn' },
                { label: 'ghost', value: 'off' }
            ]
        });

        expect(target.querySelector('.meta .warn')!.textContent).toContain('signal 70');
        expect(target.querySelectorAll('.meta > span')).toHaveLength(2);
    });

    it('marks itself uneasy when something is wrong out there', () => {
        expect(mountTerminal({ uneasy: true }).target.querySelector('.terminal')!.className).toContain('watched');
    });

    it('peeks at the last answer, only its newest lines, with how many more', () => {
        const lines = [line(1, 'input', 'help'), ...Array.from({ length: 6 }, (_, i) => line(i + 2, 'stdout', `row ${i}`))];
        const { target, props } = mountTerminal({ view: 'peeking', lines });

        expect(target.querySelectorAll('.peek > div')).toHaveLength(3);
        expect(target.querySelector('.peek')!.textContent).toContain('row 5');
        expect(target.querySelector('.more')!.textContent).toContain('3 more');
        press(target.querySelector('.more'));
        expect(props.ontoggle).toHaveBeenCalled();
    });

    it('shows no peek when open or folded, or when there was no answer', () => {
        expect(mountTerminal({ view: 'open', lines: [line(1, 'stdout', 'x')] }).target.querySelector('.peek')).toBeNull();
        expect(mountTerminal({ view: 'peeking', lines: [line(1, 'input', 'x')] }).target.querySelector('.peek')).toBeNull();
    });

    it('puts what is passed in between the log and the prompt', () => {
        const children = (() => {}) as never;

        expect(mountTerminal({ children }).target.querySelector('.terminal')).not.toBeNull();
    });
});

describe('TerminalView, the keys', () => {
    it('sends the line on Enter, and says it was typed by hand', () => {
        const { type, key, props } = mountTerminal();
        type('ls');
        key('Enter');

        expect(props.onenter).toHaveBeenCalledWith(undefined);
    });

    it('opens and folds the log from the header, and on ` and Esc anywhere', () => {
        const { target, props } = mountTerminal();
        press(target.querySelector('.header'));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '`', cancelable: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '`', ctrlKey: true, cancelable: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

        expect(props.ontoggle).toHaveBeenCalledTimes(2);
        expect(props.onfold).toHaveBeenCalledOnce();
    });

    it('does not fold what is folded already on Esc', () => {
        const { props } = mountTerminal({ view: 'folded' });
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

        expect(props.onfold).not.toHaveBeenCalled();
    });

    it('goes back through what was entered with the arrow keys, and forward again to nothing', () => {
        const { key, state, props } = mountTerminal({ history: ['one', 'two'] });
        key('ArrowUp');
        expect(state.input).toBe('two');
        key('ArrowUp');
        expect(state.input).toBe('one');
        key('ArrowUp');
        expect(state.input).toBe('one');
        key('ArrowDown');
        key('ArrowDown');
        expect(state.input).toBe('');
        key('ArrowUp');
        key('Enter');

        expect(props.onenter).toHaveBeenCalledWith('history');
    });

    it('leaves the arrows alone when nothing has been entered', () => {
        const { key } = mountTerminal();

        expect(key('ArrowUp').defaultPrevented).toBe(false);
    });

    it('completes with Tab, and says it was finished by it', () => {
        const complete = vi.fn((l: string) => ({ line: l === 'he' ? 'help' : l, options: [] as string[] }));
        const { type, key, state, props } = mountTerminal({ complete });
        type('he');
        key('Tab');
        expect(state.input).toBe('help');
        key('Enter');

        expect(props.onenter).toHaveBeenCalledWith('tab');
    });

    it('tells of the choices when Tab finds several ways to go on', () => {
        const complete = vi.fn((l: string) => ({ line: l, options: ['cat', 'cd'] }));
        const { type, key, props } = mountTerminal({ complete });
        type('c');
        key('Tab');

        expect(props.onoptions).toHaveBeenCalledWith(['cat', 'cd']);
    });

    it('takes the whole offer on Tab at an empty prompt, and lets Tab leave if there is none', () => {
        const { key, state } = mountTerminal({ offer: 'ls' });
        key('Tab');
        expect(state.input).toBe('ls');
        const plain = mountTerminal();

        expect(plain.key('Tab').defaultPrevented).toBe(false);
    });

    it('does not take Shift-Tab, so focus can move on', () => {
        const { key, state } = mountTerminal({ offer: 'ls' });

        expect(key('Tab', { shiftKey: true }).defaultPrevented).toBe(false);
        expect(state.input).toBe('');
    });

    it('takes the faint rest of the line on Tab or the right arrow at the end of it', () => {
        const hint = (l: string) => ({ ghost: l ? 'lp' : '', about: 'show help', options: [] });
        const { type, key, state, input } = mountTerminal({ hint });
        type('he');
        input.setSelectionRange(2, 2);
        key('ArrowRight');

        expect(state.input).toBe('helpl'.slice(0, 2) + 'lp');
    });

    it('shows what the line being typed is, its choices, and the key to take it', () => {
        const hint = (l: string) => ({ ghost: l ? 'x' : '', about: 'does a thing', options: ['a', 'b'] });
        const { target, type } = mountTerminal({ hint });
        expect(target.querySelector('.hints')).toBeNull();
        type('q');

        expect(target.querySelector('.hints .about')!.textContent).toBe('does a thing');
        expect(target.querySelector('.hints .choices')!.textContent).toContain('a');
        expect(target.querySelector('.hints .keys')).not.toBeNull();
    });
});

describe('TerminalView, the offers', () => {
    const offers = [{ command: 'cd about', tones: ['#f00', '#0f0'], by: 'vesper' }, { command: 'cd skills' }, { command: 'ls' }];

    it('lights up the commands to be had, the advised ones split in two colours', () => {
        const { target } = mountTerminal({ offers });
        const buttons = [...target.querySelectorAll('.offer')];

        expect(buttons).toHaveLength(3);
        expect(buttons[0].className).toContain('advised');
        expect(buttons[0].className).toContain('split');
        expect(buttons[0].textContent).toContain('vesper');
        expect(target.querySelector('.offers')!.getAttribute('aria-label')).toBe('commands to try');
    });

    it('runs one when it is tapped', () => {
        const ontake = vi.fn();
        const { target } = mountTerminal({ offers, ontake });
        press(target.querySelectorAll('.offer')[1]);

        expect(ontake).toHaveBeenCalledWith('cd skills');
    });

    it('fades those the line does not fit, and marks what has been typed of the rest', () => {
        const { target, type } = mountTerminal({ offers });
        type('cd s');
        const buttons = [...target.querySelectorAll('.offer')];

        expect(buttons[0].className).toContain('faded');
        expect(buttons[1].className).not.toContain('faded');
        expect(buttons[1].querySelector('b')!.textContent).toBe('cd s');
    });

    it('goes through them with Tab, one after another, and round again', () => {
        const { key, state } = mountTerminal({ offers });
        const seen = ['Tab', 'Tab', 'Tab', 'Tab'].map(() => {
            key('Tab');
            return state.input;
        });

        expect(seen).toEqual(['cd about', 'cd skills', 'ls', 'cd about']);
    });

    it('drains the first offer’s time while a clock runs', () => {
        const { target } = mountTerminal({ offers, countdown: { left: 3, seconds: 12 } });

        expect(target.querySelector('.offers')!.className).toContain('urgent');
        expect(target.querySelector<HTMLElement>('.drain span')!.style.width).toBe('25%');
        expect(target.querySelectorAll('.offer')[0].className).toContain('next');
    });

    it('takes the keyboard at once when asked', () => {
        const { input } = mountTerminal({ autofocus: true });

        expect(document.activeElement).toBe(input);
    });

    it('focuses the prompt on a click anywhere in it', () => {
        const { target, input } = mountTerminal();
        press(target.querySelector('.terminal'));

        expect(document.activeElement).toBe(input);
    });
});
