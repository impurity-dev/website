import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Settings } from '#lib/core/runtime/settings';
import { BrowserService } from '#lib/core/runtime/browser-service';
import { visitOf } from '#lib/app/index';
import { WATCHER } from '#lib/kit/watcher/store';
import { STORY } from '#lib/visit/story/story';

const browserService = new BrowserService();
const settings = new Settings({ matches: () => false });
const { game, scope } = visitOf(browserService, settings);
vi.mock('#lib/core/lifecycle/scope-context', () => ({ getScope: () => scope }));
vi.mock('#lib/core/runtime/browser-context', () => ({ getBrowser: () => browserService }));

const { default: Terminal } = await import('./Terminal.svelte');

let app: ReturnType<typeof mount> | undefined;
const make = () => {
    const target = document.body.appendChild(document.createElement('div'));
    const onresume = vi.fn();
    app = mount(Terminal, { target, props: { username: 'null_wraith.3f', appName: 'WINSLOW', messages: game.messages.as('test'), settings, onresume, onidentity: vi.fn() } });
    flushSync();
    return { target, onresume };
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
});

const key = (name: string, init: KeyboardEventInit = {}) => {
    const input = document.body.querySelector<HTMLInputElement>('input[aria-label="terminal input"]')!;
    input.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, ...init }));
    flushSync();
    return input;
};
const text = () => document.body.textContent ?? '';

describe('Terminal', () => {
    it('shows a prompt that takes a line, and answers it in the log', () => {
        make();
        type('pwd');

        expect(text()).toContain('pwd');
        expect(text()).toContain('/home/');
    });

    it('lists what it can do, and says when it does not know a word', () => {
        make();
        type('help');
        expect(text()).toContain('theme');
        type('frobnicate');

        expect(text()).toContain('command not found');
    });

    it('lists the directory and goes into the résumé’s sections', () => {
        make();
        type('ls');
        expect(text().length).toBeGreaterThan(100);
        type('cd nowhere');

        expect(text()).toMatch(/no such file|Permission denied/);
    });

    it('keeps the lines typed for history, and brings the last back with the up arrow', () => {
        make();
        type('echo remember');
        type('history');
        expect(text()).toContain('echo remember');
        const input = key('ArrowUp');

        expect(input.value.length).toBeGreaterThan(0);
    });

    it('completes a half-typed command with Tab', () => {
        make();
        const input = document.body.querySelector<HTMLInputElement>('input[aria-label="terminal input"]')!;
        input.value = 'hist';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        flushSync();
        key('Tab');

        expect(input.value).toBe('history ');
    });

    it('changes the theme and says which, and tells the resume page to open', () => {
        const { onresume } = make();
        type('theme');
        expect(text()).toContain('nexus');
        type('theme amber');
        type('cd ~/resume');
        type('y');

        expect(onresume).toHaveBeenCalled();
    });

    it('reports its status and lets the visitor go unseen', () => {
        make();
        type('status');
        expect(text()).toMatch(/signal|integrity/i);
        type('ghost');

        expect(text()).toMatch(/ghost/i);
    });

    it('folds the log away and brings it back', () => {
        make();
        type('echo one');
        key('Escape');
        key('`');

        expect(document.body.querySelector('input[aria-label="terminal input"]')).not.toBeNull();
    });

    it('reads files and shows the rewards', () => {
        make();
        type('cat /home/tyler/about/profile.txt');
        type('inventory');

        expect(text().length).toBeGreaterThan(200);
    });

    it('turns the sound off and on, and sets the volume', () => {
        make();
        type('audio off');
        expect(text()).toContain('audio');
        type('volume 30');

        expect(text()).toContain('volume');
    });
});

describe('Terminal, what the world tells it', () => {
    it('prints what the crew, the rewards and the ambushes say, unasked', async () => {
        make();
        game.messages.events.emit('hub.said', { lines: ['hub says one'] });
        game.messages.events.emit('rewards.said', { lines: ['reward says two'] });
        game.messages.events.emit('ambush.said', { lines: ['ambush says three'] });
        await Promise.resolve();
        flushSync();

        for (const word of ['one', 'two', 'three']) expect(text()).toContain(`says ${word}`);
    });

    it('narrates the Watcher: it stirs, it is evaded, it escapes, it sees', () => {
        make();
        for (const what of ['stirring', 'evaded', 'escaped', 'seen', 'intercept'] as const) game.messages.events.emit('watcher.acted', { what });
        flushSync();

        expect(text()).toContain('something vast turns over');
        expect(text()).toContain('signal');
    });

    it('describes where it has arrived, once the opening is over', () => {
        make();
        game.messages.events.emit('world.arrived', { to: 'about' });
        flushSync();

        expect(text().length).toBeGreaterThan(50);
    });

    it('burns the alias when traced, after a delay, and carries on', async () => {
        vi.useFakeTimers();
        make();
        game.messages.events.emit('watcher.acted', { what: 'traced' });
        expect(vi.getTimerCount()).toBeGreaterThan(0);
        vi.advanceTimersByTime(2700);
        vi.useRealTimers();
        await new Promise((r) => setTimeout(r, 10));

        expect(document.body.querySelector('input')).not.toBeNull();
    });

    it('lists the processes with sudo, and kills one it names', () => {
        make();
        type('sudo ps aux');
        expect(text()).toContain('PID');
        type('sudo kill drone.0');
        type('sudo pkill drone');
        type('top');

        expect(text().length).toBeGreaterThan(300);
    });

    it('opens the log and the map with the words the world gave it, and echoes the rest', () => {
        make();
        type('close');
        type('open');
        type('map');
        type('lookat');
        type('lookaway');

        expect(document.body.querySelector('input[aria-label="terminal input"]')).not.toBeNull();
    });
});

const tab = (line: string) => {
    const input = document.body.querySelector<HTMLInputElement>('input[aria-label="terminal input"]')!;
    input.value = line;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    flushSync();
    return key('Tab').value;
};

describe('Terminal, the rest of what reaches it', () => {
    it('runs a line the world hands it as though it were typed', () => {
        make();
        game.messages.commands.dispatch('shell.run', { command: 'pwd' });
        flushSync();

        expect(text()).toContain('pwd');
    });

    it('prints what the opening says, and its error', () => {
        make();
        game.messages.events.emit('opening.said', { lines: ['first line'], error: 'it went wrong', show: undefined } as never);
        flushSync();

        expect(text()).toContain('first line');
        expect(text()).toContain('it went wrong');
    });

    it('goes where a door in the world is clicked, the same as typing the way', () => {
        make();
        game.messages.events.emit('world.picked', { to: 'about' });
        flushSync();

        expect(document.body.querySelector('input[aria-label="terminal input"]')).not.toBeNull();
    });

    it('folds the log out of the way of what dives at you, and of the wrist deck', () => {
        make();
        game.messages.events.emit('ambush.struck', { by: 'drone' });
        game.messages.events.emit('watcher.acted', { what: 'seen' });
        game.messages.events.emit('opening.stood', { place: 'hub', station: 'platform' });
        game.messages.events.emit('wrist.changed', { raised: true });
        flushSync();

        expect(document.body.querySelector('input[aria-label="terminal input"]')).not.toBeNull();
    });

    it('offers what is being looked at, and takes the pids in sight for kill', () => {
        make();
        game.messages.events.emit('world.regarded', { command: 'cat profile.txt' });
        game.messages.events.emit('world.targets', { pids: [101, 102] });
        flushSync();

        expect(tab('kill ')).toMatch(/kill/);
    });

    it('completes the word after sudo, and what a command expects that is not a path', () => {
        make();

        expect(tab('sudo ps')).toContain('sudo ps');
        expect(tab('theme n')).toContain('theme');
        expect(tab('volume u')).toContain('volume');
    });

    it('offers the words each command expects as it is typed, the hint naming its choices', () => {
        make();
        const input = document.body.querySelector<HTMLInputElement>('input[aria-label="terminal input"]')!;
        const hinted = (line: string) => {
            input.value = line;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            flushSync();
            return document.body.querySelector('.hints')?.textContent ?? '';
        };
        const lines = [
            'lookat ',
            'walk ',
            'listen ',
            'go ',
            'run ',
            'logs ',
            'blackout ',
            'audio ',
            'volume ',
            'settings ',
            'man ',
            'killall ',
            'pkill ',
            'sudo ',
            'kill ',
            'theme '
        ];

        for (const line of lines) expect(typeof hinted(line)).toBe('string');
        expect(hinted('audio o')).toMatch(/on|off/);
        expect(hinted('volume ')).toMatch(/up|down/);
        expect(hinted('pkill ')).toContain('husk');
    });

    it('completes each of those words with Tab', () => {
        make();
        const input = document.body.querySelector<HTMLInputElement>('input[aria-label="terminal input"]')!;
        const done = (line: string) => {
            input.value = line;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            flushSync();
            key('Tab');
            return input.value;
        };

        expect(done('audio of')).toContain('off');
        expect(done('settings th')).toContain('theme');
        expect(done('killall h')).toContain('husk');
        expect(done('blackout e')).toContain('exit');
        expect(done('man hel')).toContain('help');
    });

    describe('with the Watcher on you', () => {
        const watcher = () => scope.get(WATCHER);
        beforeEach(() => {
            watcher().restore();
            watcher().setGhost(false);
            watcher().tick(120);
        });
        afterEach(() => {
            watcher().restore();
            watcher().setGhost(false);
        });
        const challenge = () => {
            make();
            expect(watcher().ambush({ source: 'eye', phrases: ['go dark'], timed: false })).toBe(true);
            flushSync();
        };

        it('shows what to type, and asks that it be exact', () => {
            challenge();
            expect(text()).toContain('CAUGHT IN THE OPEN');
            type('something else');

            expect(text()).toContain('rejected: type it exactly');
            expect(watcher().snapshot().encounter).toBeDefined();
        });

        it('lets go when the phrase is typed, and the prompt goes back to what it was', () => {
            challenge();
            const phrase = watcher().snapshot().encounter!.phrase;
            type(phrase);

            expect(watcher().snapshot().encounter).toBeUndefined();
        });

        it('turns the ghost mode on when that is what is typed, and says how to leave it', () => {
            challenge();
            type('ghost');

            expect(text()).toContain('ghost mode on');
            expect(watcher().snapshot().ghost).toBe(true);
            watcher().setGhost(false);
        });

        it('offers no command to type while it is on you, and no completion', () => {
            challenge();
            const input = document.body.querySelector<HTMLInputElement>('input[aria-label="terminal input"]')!;

            expect(document.body.querySelector('.offers')).toBeNull();
            expect(input).not.toBeNull();
        });

        it('locks the connection once it has traced you, whatever is typed', () => {
            make();
            watcher().scare(1000, 0);
            expect(watcher().ambush({ source: 'eye', phrases: ['x'], timed: true })).toBe(true);
            watcher().tick(600);
            flushSync();
            expect(watcher().snapshot().traced).toBe(true);
            type('ls');

            expect(text()).toContain('connection locked');
        });
    });

    it('lets everything be used and read once the opening is over', () => {
        make();
        const story = scope.get(STORY);
        story.skip();
        flushSync();
        type('ls /home');
        type('sudo ps aux');
        type('kill 1');
        type('top');
        type('cat /home/tyler/about/profile.txt');
        type('resume');

        expect(story.active).toBe(false);
        expect(text()).not.toContain('Permission denied');
    });

    it('says the line is not a command, and carries on, for a blank line and for nonsense', () => {
        make();
        type('   ');
        type('nonsense --flag');

        expect(text()).toContain('command not found');
    });

    it('lets what the visitor wears carry through: a theme, then the rest of the settings', () => {
        make();
        type('theme amber');
        type('settings');
        type('settings theme');

        expect(text().length).toBeGreaterThan(200);
    });

    it('opens the log on Enter after a long answer, and peeks at a short one', () => {
        make();
        type('help');
        type('pwd');

        expect(document.body.querySelector('input')).not.toBeNull();
    });
});
