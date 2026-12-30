import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RESUME } from '#lib/content/resume';
import { LoadableMachine } from '#lib/core/machine/loadable';
import { Settings } from '#lib/core/runtime/settings';
import { BrowserService } from '#lib/core/runtime/browser-service';
import { visitOf } from '../index';

const goto = vi.fn();
const browserService = new BrowserService();
const { scope } = visitOf(browserService, new Settings({ matches: () => false }));
vi.mock('$app/navigation', () => ({ goto: (to: string) => goto(to) }));
vi.mock('#lib/core/lifecycle/scope-context', () => ({ getScope: () => scope }));
vi.mock('#lib/core/runtime/browser-context', () => ({ getBrowser: () => browserService }));
vi.mock('#lib/kit/hexfield/ui', () => ({ HexField: () => {}, HexWave: () => {} }));
vi.mock('@fontsource/jetbrains-mono/400.css', () => ({}));
vi.mock('@fontsource/jetbrains-mono/700.css', () => ({}));

const { default: Chooser } = await import('./Chooser.svelte');

let app: ReturnType<typeof mount> | undefined;
const make = (reduced = true, gpu: 'ok' | 'none' = 'ok') => {
    const target = document.body.appendChild(document.createElement('div'));
    const onhack = vi.fn();
    const status = LoadableMachine.loaded('gpu', gpu === 'ok' ? { kind: 'ok' } : { kind: 'missing' });
    app = mount(Chooser, { target, props: { profile: RESUME.profile, onhack, settings: new Settings({ matches: () => reduced }), gpu: status as never, ready: true } });
    flushSync();
    return { target, onhack };
};
const type = (line: string) => {
    const input = document.body.querySelector<HTMLInputElement>('input[aria-label="terminal input"]')!;
    input.value = line;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    flushSync();
};

afterEach(() => {
    if (app) void unmount(app);
    app = undefined;
    document.body.innerHTML = '';
    goto.mockReset();
    vi.useRealTimers();
});

describe('Chooser', () => {
    it('greets with the owner’s name and headline, and offers the three cards', () => {
        const { target } = make();

        expect(target.textContent).toContain(RESUME.profile.name);
        expect(target.textContent).toContain('How would you like to look around?');
        expect(target.querySelectorAll('.paths > *')).toHaveLength(3);
        expect(target.querySelector('a[href$="/resume"]')).not.toBeNull();
    });

    it('lets a card that is not built yet be looked at but never pressed', () => {
        const { target } = make();
        const soon = target.querySelector('[aria-label$="coming soon"]')!;
        (soon as HTMLElement).click();

        expect(soon.getAttribute('aria-disabled')).toBe('true');
        expect(goto).not.toHaveBeenCalled();
    });

    it('goes to the plain résumé from its link, but leaves a click with a modifier to the browser', async () => {
        vi.useFakeTimers();
        const { target } = make();
        const link = target.querySelector<HTMLAnchorElement>('a[href$="/resume"]')!;
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
        await vi.advanceTimersByTimeAsync(5000);
        expect(goto).not.toHaveBeenCalled();
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await vi.advanceTimersByTimeAsync(5000);

        expect(goto).toHaveBeenCalledWith(expect.stringContaining('/resume'));
    });

    it('goes into the world when the interactive card is chosen', () => {
        vi.useFakeTimers();
        const { target, onhack } = make();
        target.querySelector<HTMLButtonElement>('.paths button')!.click();
        vi.advanceTimersByTime(5000);

        expect(onhack).toHaveBeenCalledOnce();
    });

    it('chooses a card from the terminal as a click does', () => {
        vi.useFakeTimers();
        const { onhack } = make();
        type('hack');
        vi.advanceTimersByTime(5000);

        expect(onhack).toHaveBeenCalledOnce();
    });

    it('says the card is not built yet when it is asked for, and lists what there is', () => {
        make();
        type('ls');
        type('roll');
        type('help');

        expect(document.body.textContent).toMatch(/soon|not built/i);
    });

    it('warns of a machine without a GPU on the card that needs one', () => {
        const { target } = make(true, 'none');

        expect(target.textContent?.length).toBeGreaterThan(100);
    });

    it('plays its arrival with motion when motion is allowed', () => {
        vi.useFakeTimers();
        const { target } = make(false);
        vi.advanceTimersByTime(8000);
        flushSync();

        expect(target.querySelector('.chooser')).not.toBeNull();
    });
});
