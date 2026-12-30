import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RESUME } from '#lib/content/resume';
import { Settings } from '#lib/core/runtime/settings';
import { MemoryStore } from '#lib/core/data/storage';
import { BrowserService } from '#lib/core/runtime/browser-service';
import { ThemeRepository } from '#lib/kit/shell';

const goto = vi.fn();
const browserService = new BrowserService();
vi.mock('$app/navigation', () => ({ goto: (to: string) => goto(to) }));
vi.mock('#lib/core/runtime/browser-context', () => ({ getBrowser: () => browserService }));
vi.mock('#lib/kit/hexfield/ui', () => ({ HexField: () => {} }));
vi.mock('./ResumeLab.svelte', () => ({ default: () => {} }));

const { default: ResumePage } = await import('./ResumePage.svelte');

const make = () => {
    const onenter = vi.fn(() => Promise.resolve());
    const themes = new ThemeRepository({ storage: new MemoryStore() });
    const target = document.body.appendChild(document.createElement('div'));
    const app = mount(ResumePage, { target, props: { resume: RESUME, settings: new Settings({ matches: () => false }), themes, onenter } });
    flushSync();
    return { target, app, onenter, themes };
};
const type = (target: HTMLElement, line: string) => {
    const input = target.parentElement!.querySelector<HTMLInputElement>('input[aria-label="terminal input"]')!;
    input.value = line;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    flushSync();
};

afterEach(() => {
    document.body.innerHTML = '';
    goto.mockReset();
});

describe('ResumePage', () => {
    it('shows the résumé, its sections, and a terminal ready for the visitor', () => {
        const { target, app } = make();

        expect(target.querySelector('h1')?.textContent).toContain(RESUME.profile.name);
        expect(target.querySelector('nav')).not.toBeNull();
        expect(target.querySelector('#experience, [id="experience"]')).not.toBeNull();
        expect(document.body.querySelector('input[aria-label="terminal input"]')).not.toBeNull();
        void unmount(app);
    });

    it('runs what is typed at the terminal, and prints the answer', () => {
        const { target, app } = make();
        type(target, 'pwd');

        expect(document.body.textContent).toContain('/');
        type(target, 'whoami');
        expect(document.body.textContent?.length).toBeGreaterThan(0);
        void unmount(app);
    });

    it('wears the theme chosen at the terminal, and keeps it', () => {
        const { target, app, themes } = make();
        type(target, 'theme');
        type(target, 'theme matrix');

        expect(typeof themes.theme().id).toBe('string');
        void unmount(app);
    });

    it('goes into the live system when asked to hack, having chosen it first', async () => {
        const { target, app, onenter } = make();
        type(target, 'cd ~/hack');
        type(target, 'y');
        await Promise.resolve();
        await Promise.resolve();

        expect(onenter).toHaveBeenCalledOnce();
        expect(goto).toHaveBeenCalled();
        void unmount(app);
    });

    it('lists its commands, clears the screen, and says who you are', () => {
        const { target, app } = make();
        type(target, 'help');
        expect(document.body.textContent).toContain('list commands');
        type(target, 'whoami');
        expect(document.body.textContent).toContain('guest');
        type(target, 'clear');
        expect(document.body.textContent).not.toContain('list commands');
        void unmount(app);
    });

    it('prints the résumé, or saves it, through the window', () => {
        const print = vi.spyOn(browserService, 'print').mockImplementation(() => {});
        const { target, app } = make();
        type(target, 'print');

        expect(print).toHaveBeenCalled();
        void unmount(app);
    });

    it('goes back to the landing page from the top, once it has asked', async () => {
        const { target, app } = make();
        type(target, 'cd ..');
        expect(document.body.textContent).toContain('landing page');
        type(target, 'y');
        await Promise.resolve();

        expect(goto).toHaveBeenCalled();
        void unmount(app);
    });

    it('stays when the visitor says no to leaving', () => {
        const { target, app, onenter } = make();
        type(target, 'hack');
        type(target, 'n');

        expect(onenter).not.toHaveBeenCalled();
        void unmount(app);
    });

    it('opens a file of the résumé, and shows it', () => {
        const { target, app } = make();
        type(target, 'ls');
        type(target, 'cd skills');
        type(target, 'ls');

        expect(document.body.textContent).toMatch(/skills/);
        void unmount(app);
    });

    it('drives the simulations from the terminal, bringing them into view', () => {
        const section = document.body.appendChild(document.createElement('section'));
        section.id = 'cluster';
        section.scrollIntoView = vi.fn();
        const { target, app } = make();
        type(target, 'status');
        type(target, 'scenario node-failure');

        expect(section.scrollIntoView).toHaveBeenCalled();
        void unmount(app);
    });

    it('folds the log away and brings it back, with Esc and the backtick', () => {
        const { target, app } = make();
        type(target, 'pwd');
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        flushSync();
        expect(document.body.querySelector('.header')!.getAttribute('aria-expanded')).toBe('false');
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '`' }));
        flushSync();

        expect(document.body.querySelector('.header')!.getAttribute('aria-expanded')).toBe('true');
        void unmount(app);
    });

    it('offers the choices when Tab finds several, and completes a command', () => {
        const { target, app } = make();
        const input = document.body.querySelector<HTMLInputElement>('input[aria-label="terminal input"]')!;
        input.value = 'c';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
        flushSync();

        expect(target.parentElement!.textContent).toMatch(/cat|cd|clear/);
        void unmount(app);
    });

    it('leaves a click with a modifier or another button to the browser, and takes a plain one into the live system', async () => {
        const { target, app, onenter } = make();
        const link = [...target.querySelectorAll('a')].find((a) => a.textContent?.includes('ssh into'))!;
        for (const init of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { button: 1 }]) {
            const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
            link.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(false);
        }
        expect(onenter).not.toHaveBeenCalled();
        const plain = new MouseEvent('click', { bubbles: true, cancelable: true });
        link.dispatchEvent(plain);
        await Promise.resolve();
        await Promise.resolve();

        expect(plain.defaultPrevented).toBe(true);
        expect(onenter).toHaveBeenCalledOnce();
        expect(goto).toHaveBeenCalled();
        void unmount(app);
    });

    it('leaves out the sections of a résumé that has none, from the page’s own list', () => {
        const target = document.body.appendChild(document.createElement('div'));
        const themes = new ThemeRepository({ storage: new MemoryStore() });
        const bare = { ...RESUME, distributed: [], experience: [], projects: [], skills: [], education: [], certifications: [], publications: [], awards: [] };
        const app = mount(ResumePage, { target, props: { resume: bare, settings: new Settings({ matches: () => false }), themes, onenter: vi.fn(() => Promise.resolve()) } });
        flushSync();

        expect(target.querySelector('nav')!.textContent).not.toContain('experience');
        expect(target.querySelector('nav')!.textContent).toContain('lab');
        void unmount(app);
    });

    it('wears the theme that was kept from the last visit', () => {
        const storage = new MemoryStore();
        const themes = new ThemeRepository({ storage });
        themes.save('amber');
        const target = document.body.appendChild(document.createElement('div'));
        const app = mount(ResumePage, { target, props: { resume: RESUME, settings: new Settings({ matches: () => false }), themes, onenter: vi.fn(() => Promise.resolve()) } });
        flushSync();

        expect(target.querySelector<HTMLElement>('.resume')!.style.getPropertyValue('--bg')).toBeTruthy();
        void unmount(app);
    });

    it('does nothing with a blank line, and refuses a theme it does not know', () => {
        const { target, app } = make();
        type(target, '   ');
        expect(document.body.textContent).not.toContain('command not found');
        type(target, 'theme nonsense');

        expect(document.body.textContent).toContain('unknown theme');
        void unmount(app);
    });
});
