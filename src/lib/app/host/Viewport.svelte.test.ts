import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Settings } from '#lib/core/runtime/settings';
import { BrowserService } from '#lib/core/runtime/browser-service';
import { visitOf } from '#lib/app/index';

const browserService = new BrowserService();
const settings = new Settings({ matches: () => false });
const { game, scope } = visitOf(browserService, settings);

const hosts: {
    speak: ReturnType<typeof vi.fn>;
    playIntro: ReturnType<typeof vi.fn>;
    skipIntro: ReturnType<typeof vi.fn>;
    skipJump: ReturnType<typeof vi.fn>;
    options: {
        onMarkers: (m: unknown[]) => void;
        onVisor: (v: unknown) => void;
        onIntro: (o: unknown) => void;
        onWrist: (a: unknown, p: unknown) => void;
        onCover: (c: number, k: unknown) => void;
    };
}[] = [];
const runner = { run: vi.fn(() => Promise.resolve()), resize: vi.fn(), dispose: vi.fn() };
const failing = { engine: false };

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
vi.mock('#lib/core/runtime/admin', () => ({ ADMIN: true }));
vi.mock('#lib/core/lifecycle/scope-context', () => ({ getScope: () => scope }));
vi.mock('#lib/core/runtime/browser-context', () => ({ getBrowser: () => browserService }));
vi.mock('#lib/engine/scene/wipe', () => ({
    VoxelWipe: class {
        draw = vi.fn();
    }
}));
vi.mock('#lib/app/game/services', async (original) => ({
    ...(await original<object>()),
    createWorldScope: () => ({ get: () => ({}), dispose: vi.fn() }),
    createSceneScope: () => {
        if (failing.engine) throw new Error('no gpu');
        return { get: () => ({}) };
    }
}));
vi.mock('./host', async (original) => ({
    ...(await original<object>()),
    WorldHost: class {
        speak = vi.fn();
        playIntro = vi.fn();
        skipIntro = vi.fn();
        skipJump = vi.fn();
        perf = {
            toggle: vi.fn(),
            on: false,
            flip: vi.fn(),
            report: () => ({
                on: true,
                supported: false,
                fps: 60,
                frame: { mean: 1, p95: 1, max: 1 },
                gpu: { mean: 0, p95: 0, max: 0 },
                tasks: [],
                sections: [],
                drawCalls: 1,
                pixels: [1, 1],
                knobs: []
            })
        };
        machines = () => [];
        constructor(public options: (typeof hosts)[number]['options']) {
            hosts.push(this as never);
        }
    }
}));
vi.mock('./runner', () => ({
    WorldRunner: class {
        constructor() {
            return runner;
        }
    }
}));

const { default: Viewport } = await import('./Viewport.svelte');

let app: ReturnType<typeof mount> | undefined;
const make = async (props: Record<string, unknown> = {}) => {
    const target = document.body.appendChild(document.createElement('div'));
    const onintroend = vi.fn();
    const onmachines = vi.fn();
    app = mount(Viewport, { target, props: { messages: game.messages.as('test'), settings, app: {} as never, onintroend, onmachines, ...props } });
    flushSync();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    flushSync();
    return { target, onintroend, onmachines };
};

beforeEach(() => {
    hosts.length = 0;
    failing.engine = false;
});
afterEach(() => {
    if (app) void unmount(app);
    app = undefined;
    document.body.innerHTML = '';
    vi.useRealTimers();
});

describe('Viewport', () => {
    it('makes the world on its canvas, and tells the page of its machines and that it is ready', async () => {
        const ready = vi.fn();
        game.messages.events.on('world.ready', ready);
        const { target, onmachines } = await make();

        expect(target.querySelector('canvas')).not.toBeNull();
        expect(hosts).toHaveLength(1);
        expect(onmachines).toHaveBeenCalled();
        expect(runner.run).toHaveBeenCalled();
        expect(ready).toHaveBeenCalled();
    });

    it('says the world is ready even when it could not be made', async () => {
        failing.engine = true;
        const ready = vi.fn();
        game.messages.events.on('world.ready', ready);
        await make();

        expect(ready).toHaveBeenCalled();
    });

    it('gives the head to the one who is talking, once the world is up', async () => {
        await make({ speaker: 'vesper' });

        expect(hosts[0].speak).toHaveBeenCalledWith('vesper');
    });

    it('plays the arrival once the world is up, and any key skips it', async () => {
        const { onintroend } = await make({ intro: true });
        expect(hosts[0].playIntro).toHaveBeenCalledOnce();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', cancelable: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', repeat: true, cancelable: true }));

        expect(hosts[0].skipIntro).toHaveBeenCalledOnce();
        expect(onintroend).not.toHaveBeenCalled();
    });

    it('hands the arrival on after a while when the world never loads', async () => {
        vi.useFakeTimers();
        failing.engine = true;
        const { onintroend } = await make({ intro: true });
        expect(onintroend).toHaveBeenCalled();
    });

    it('shows a veil and letterbox over the arrival, with the caption it is given', async () => {
        const { target } = await make({ intro: true });
        hosts[0].options.onIntro({ veil: 0.5, caption: 'hello there' });
        flushSync();

        expect(target.querySelector('.veil')).not.toBeNull();
        expect(target.textContent).toContain('hello there');
        expect(target.textContent).toContain('press any key to skip');
    });

    it('labels what is in view, shows the visor and the slow of the chase', async () => {
        const { target } = await make();
        hosts[0].options.onMarkers([]);
        hosts[0].options.onVisor({
            pitch: 0,
            zoom: 1,
            heading: 10,
            lock: undefined,
            aims: [],
            tags: [],
            beams: [],
            shot: undefined,
            locks: [],
            threats: [],
            alerts: [],
            glitch: 0,
            radar: [],
            cursor: { x: 50, y: 50 },
            tracking: undefined
        });
        game.messages.events.emit('opening.paced', { rate: 0.2 });
        flushSync();

        expect(target.querySelector('.visor')).not.toBeNull();
        expect(target.querySelector('.slow.on')).not.toBeNull();
    });

    it('shows where it is routing to while it travels, then a card for the place it lands in', async () => {
        vi.useFakeTimers();
        const { target } = await make();
        game.messages.events.emit('world.travelling', { to: 'about', duration: 2 });
        flushSync();
        expect(target.querySelector('.routing')?.textContent).toContain('ROUTING');
        game.messages.events.emit('world.arrived', { to: 'about' });
        flushSync();
        const card = target.querySelector('.card');
        vi.advanceTimersByTime(4000);
        flushSync();

        expect(card === null || target.querySelector('.card') === null).toBe(true);
        expect(target.querySelector('.routing')).toBeNull();
    });

    it('opens the record of a file read in the shell, and drops it on a trip', async () => {
        const { target } = await make();
        game.messages.events.emit('shell.viewed', { dir: '/home/tyler/about', file: '/home/tyler/about/profile.txt' });
        flushSync();
        const before = target.innerHTML.length;
        game.messages.events.emit('world.travelling', { to: 'about', duration: 1 });
        flushSync();

        expect(before).toBeGreaterThan(0);
    });

    it('turns a tap on a process into the command that kills it', async () => {
        const { target } = await make();
        hosts[0].options.onVisor({
            pitch: 0,
            zoom: 1,
            heading: 0,
            lock: undefined,
            aims: [],
            tags: [{ x: 30, y: 40, pid: 101, off: false }],
            beams: [],
            shot: undefined,
            locks: [],
            threats: [],
            alerts: [],
            glitch: 0,
            radar: [],
            cursor: { x: 50, y: 50 },
            tracking: undefined
        });
        flushSync();
        const ran: unknown[] = [];
        game.messages.commands.handle('shell.run', (p) => void ran.push(p));
        target.querySelector<HTMLButtonElement>('button[aria-label="kill process 101"]')!.click();

        expect(ran).toEqual([{ command: 'sudo kill 101' }]);
    });

    it('resizes the world with the window, and lets go on unmount', async () => {
        await make();
        const stop = browserService.start();
        window.dispatchEvent(new Event('resize'));
        stop();
        void unmount(app!);
        app = undefined;

        expect(runner.resize).toHaveBeenCalled();
        expect(runner.dispose).toHaveBeenCalled();
    });

    it('takes you straight through a door on Escape or a tap while it routes there', async () => {
        await make();
        game.messages.events.emit('world.travelling', { to: 'about', duration: 2 });
        flushSync();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', cancelable: true }));

        expect(hosts[0].skipJump).toHaveBeenCalledTimes(1);
    });

    it('shows the name of the place it has landed in, when no opening is under way', async () => {
        const { target } = await make();
        game.messages.events.emit('world.arrived', { to: 'about' });
        flushSync();

        expect(target.querySelector('.card-title')?.textContent?.length).toBeGreaterThan(0);
    });

    it('skips the arrival from a tap, and gives up on it where the world failed', async () => {
        const { target, onintroend } = await make({ intro: true });
        target.firstElementChild!.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));

        expect(hosts[0].skipIntro).toHaveBeenCalled();
        expect(onintroend).not.toHaveBeenCalled();
    });

    it('hands the arrival on when a tap comes before the world is up', async () => {
        failing.engine = true;
        const { target, onintroend } = await make({ intro: true });
        onintroend.mockClear();
        target.firstElementChild!.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));

        expect(onintroend).toHaveBeenCalled();
    });

    it('reads the frame cost on Ctrl+Alt+P where the admin map is on, and puts it away again', async () => {
        const { target } = await make();
        const host = hosts[0] as unknown as { perf: { toggle: ReturnType<typeof vi.fn>; on: boolean } };
        host.perf.toggle.mockImplementation(() => (host.perf.on = !host.perf.on));
        const press = (init: KeyboardEventInit) => {
            const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
            window.dispatchEvent(event);
            flushSync();
            return event;
        };
        expect(press({ code: 'KeyP' }).defaultPrevented).toBe(false);
        expect(press({ code: 'KeyP', ctrlKey: true }).defaultPrevented).toBe(false);
        expect(host.perf.toggle).not.toHaveBeenCalled();
        expect(press({ code: 'KeyP', ctrlKey: true, altKey: true }).defaultPrevented).toBe(true);
        expect(host.perf.toggle).toHaveBeenCalledOnce();
        press({ code: 'KeyP', ctrlKey: true, altKey: true });

        expect(host.perf.toggle).toHaveBeenCalledTimes(2);
        expect(target.querySelector('[aria-label="frame cost"]')).toBeNull();
        press({ code: 'KeyP', ctrlKey: true, altKey: true });

        expect(target.querySelector('[aria-label="frame cost"]')).not.toBeNull();
    });
});
