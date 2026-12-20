import { flushSync, tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { press, screens } from '#lib/_test/mount';
import { Settings } from '#lib/core/runtime/settings';
import Breach from './Breach.svelte';

const { show } = screens();
const settings = (reduced = false) => new Settings({ matches: () => reduced });

const breach = (over: Record<string, unknown> = {}, reduced = false) => {
    vi.useFakeTimers();
    const handlers = { ondone: vi.fn(), onkey: vi.fn(), onprint: vi.fn(), onstage: vi.fn() };
    const target = show(Breach, { appName: 'NEXUS', settings: settings(reduced), ...handlers, ...over });
    const pass = (ms: number) => {
        vi.advanceTimersByTime(ms);
        flushSync();
    };
    const input = () => target.querySelector<HTMLInputElement>('input')!;
    const text = () => target.querySelector('.log')!.textContent!;
    return { target, pass, input, text, ...handlers };
};

describe('Breach, the dark and the boot', () => {
    it('is a recruiter’s monitor in the dark, the target named on it, the access meter at zero', () => {
        const { target } = breach();

        expect(target.querySelector('.dark')).not.toBeNull();
        expect(target.querySelector('.ascii')!.textContent).toContain('NEXUS');
        expect(target.querySelector('.meter')!.getAttribute('aria-label')).toBe('access');
        expect(target.querySelector('.prompt')).toBeNull();
    });

    it('boots by itself once the tube has warmed, a line at a time, then offers the first command', () => {
        const { target, pass, text, onstage } = breach();
        pass(2800);
        pass(6000);
        pass(2000);

        expect(text().length).toBeGreaterThan(20);
        expect(target.querySelector('.prompt')).not.toBeNull();
        expect(onstage).toHaveBeenCalledWith('link');
    });

    it('boots at once under reduced motion', () => {
        const { target, pass } = breach({}, true);
        pass(3000);

        expect(target.querySelector('.prompt')).not.toBeNull();
    });
});

describe('Breach, the commands', () => {
    const booted = (over: Record<string, unknown> = {}, reduced = true) => {
        const b = breach(over, reduced);
        b.pass(reduced ? 3000 : 12_000);
        return b;
    };

    it('runs the offered line when its button is pressed, ticking the keys and the print', () => {
        const { target, pass, onkey, onprint, text } = booted({}, false);
        press(target.querySelector('.help button'));
        pass(3000);

        expect(onkey).toHaveBeenCalled();
        expect(onprint).toHaveBeenCalled();
        expect(text()).toContain('ifup ghost0');
    });

    it('takes what is typed, on Enter, and clears the prompt', async () => {
        const { input, pass, text } = booted();
        input().value = 'help';
        input().dispatchEvent(new Event('input', { bubbles: true }));
        input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await tick();
        pass(2000);

        expect(input().value).toBe('');
        expect(text()).toContain('help');
    });

    it('runs the offer when Enter is pressed on an empty prompt, and Tab fills it in', () => {
        const { input, pass, text } = booted();
        input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
        flushSync();
        expect(input().value).toBe('ifup ghost0');
        input().value = '';
        input().dispatchEvent(new Event('input', { bubbles: true }));
        input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        pass(2000);

        expect(text()).toContain('ifup ghost0');
    });

    it('goes through every stage by taking each offer, hides the password, and goes in', () => {
        const { target, pass, onstage, ondone, input } = booted();
        const stages = new Set<string>();
        for (let i = 0; i < 12 && !target.querySelector('.meter + *, .prompt') === false; i++) {
            if (!target.querySelector('.help button') && !target.querySelector('.prompt')) break;
            if (input()?.type === 'password') stages.add('password');
            const button = target.querySelector('.help button');
            if (!button) break;
            press(button);
            pass(3000);
        }
        pass(3000);

        expect(stages.has('password')).toBe(true);
        expect(onstage).toHaveBeenCalledWith('biometric');
        expect(ondone).toHaveBeenCalledOnce();
    });

    it('can begin part way, and says what has been said already', () => {
        const { target, text } = breach({ at: 'recon' }, true);
        vi.advanceTimersByTime(3000);
        flushSync();

        expect(text().length).toBeGreaterThan(0);
        expect(target.querySelector('.prompt')).not.toBeNull();
    });

    it('shows the capture over the console once it has the screen', () => {
        const { target } = breach({ capturing: true, children: (() => {}) as never }, true);

        expect(target.querySelector('.console')!.className).toContain('away');
    });
});
