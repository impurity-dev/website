import { describe, expect, it, vi } from 'vitest';
import { HUB_ID } from '#lib/content/locations';
import { inOwnerHome, OWNER_HOME, walk } from '#lib/content/fs';
import { anyPath, commandLine, fc, property } from '#lib/_test/property';
import { SERVICES } from '#lib/kit/watcher/watcher-services';
import { createCommands, type NavigationState } from './commands';
import { Confirm } from './confirm';
import { TerminalSession, type Terminal } from '#lib/kit/shell/session';
import { DEFAULT_THEME } from '#lib/kit/shell/themes/themes';

/** The shell with a host that does nothing; `open` says whether the opening is over. */
const setup = (open: boolean, dir = '/home/guest') => {
    const said: string[] = [];
    const terminal: Terminal = {
        print: vi.fn((line: string) => void said.push(line)),
        error: vi.fn((line: string) => void said.push(line)),
        input: vi.fn(),
        clear: vi.fn()
    };
    const state: NavigationState = { cwd: HUB_ID, dir };
    const drones = [0, 0, 0, 0];
    const confirm = new Confirm();
    const host = {
        alias: 'hollow_moth.3f',
        verify: () => Promise.resolve(),
        theme: DEFAULT_THEME,
        setTheme: vi.fn(),
        vitals: { integrity: 65, maxIntegrity: 100, ghost: false },
        setGhost: vi.fn(),
        intro: vi.fn(),
        resume: vi.fn(),
        sound: { muted: false, volume: 0.7 },
        setSound: vi.fn(),
        show: vi.fn(),
        ping: vi.fn(),
        drones: { status: () => drones, kill: () => true },
        services: { status: () => [0, 0, 0, 0, 0], kill: () => true },
        serviceNames: SERVICES,
        restartSeconds: { drone: 25, service: 20 },
        defaultVolume: 0.7,
        watching: 'dormant',
        provoke: vi.fn(),
        open: vi.fn(),
        history: ['ls'],
        confirm: (question: string, yes: () => void) => confirm.ask(terminal, question, yes),
        denied: open ? undefined : inOwnerHome
    };
    const navigate = vi.fn();
    const shell = new TerminalSession({
        terminal,
        commands: createCommands(terminal, navigate, state, host),
        confirm
    });
    return { shell, said, state, navigate };
};

const HOMES = walk(OWNER_HOME, true)
    .filter(({ node }) => node.kind === 'dir')
    .map(({ path }) => path)
    .concat(OWNER_HOME);

/** The ways of naming a directory: in full, with `~tyler`, or round about. */
const naming = (path: string) => [path, path.replace(OWNER_HOME, '~tyler'), `${path}/../${path.split('/').at(-1)}`];

const NAMES = [
    'help',
    'clear',
    'echo',
    'pwd',
    'ls',
    'cd',
    'whoami',
    'verify',
    'theme',
    'status',
    'ghost',
    'intro',
    'resume',
    'audio',
    'volume',
    'settings',
    'cat',
    'tree',
    'find',
    'grep',
    'ps',
    'kill',
    'man',
    'open',
    'history',
    'close',
    'sudo',
    'skip',
    'ssh'
];

/** A real command with arguments that may or may not suit it, so the commands themselves are reached. */
const aimed = fc
    .tuple(fc.constantFrom(...NAMES), fc.array(fc.oneof(anyPath, fc.constantFrom('-l', '-a', 'on', 'off', 'up', '50', '900', '*', 'reset')), { maxLength: 4 }))
    .map(([name, args]) => [name, ...args].join(' '));

describe('the shell, for any line typed', () => {
    property('runs a real command with any arguments, and says nothing of undefined', [aimed], async (line) => {
        const { shell, said } = setup(true);
        await shell.exec(line);
        for (const out of said) expect(out).not.toMatch(/undefined|\[object/);
    });

    property('never throws, and never prints undefined or [object', [commandLine], async (line) => {
        fc.pre(!/undefined|\[object/.test(line));
        const { shell, said } = setup(true);
        await shell.exec(line);
        for (const out of said) expect(out).not.toMatch(/undefined|\[object/);
    });

    property('keeps the prompt: a second line still runs after any first', [commandLine], async (line) => {
        const { shell, said } = setup(true);
        await shell.exec(line);
        said.length = 0;
        await shell.exec('echo still here');
        expect(said).toContain('still here');
    });
});

describe('cd into the owner’s home', () => {
    const directory = fc.constantFrom(...HOMES).chain((path) => fc.constantFrom(...naming(path)));

    property('is Permission denied until the opening is over', [directory], async (path) => {
        const { shell, said, state, navigate } = setup(false);
        await shell.exec(`cd ${path}`);
        expect(said.at(-1)).toBe(`bash: cd: ${path}: Permission denied`);
        expect(state.dir).toBe('/home/guest');
        expect(navigate).not.toHaveBeenCalled();
    });

    property('is never denied after it', [directory], async (path) => {
        const { shell, said } = setup(true);
        await shell.exec(`cd ${path}`);
        expect(said.join('\n')).not.toContain('Permission denied');
    });

    it('names every directory of the home it tries', () => {
        expect(HOMES.length).toBeGreaterThan(5);
    });
});
