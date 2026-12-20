import { describe, expect, it, vi } from 'vitest';
import { HUB_ID, LOCATIONS, locationPath } from '#lib/content/locations';
import { RESUME } from '#lib/content/resume';
import { arrivalLines, createCommands, type NavigationState } from './commands';
import { Confirm } from './confirm';
import { TerminalSession, type Terminal } from '#lib/kit/shell/session';
import { DEFAULT_THEME, THEMES, type TerminalTheme } from '#lib/kit/shell/themes/themes';
import { SERVICES } from '#lib/kit/watcher/watcher-services';

const setup = (cwd = HUB_ID) => {
    const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
    const navigate = vi.fn();
    const state: NavigationState = {
        cwd,
        dir: locationPath(cwd === HUB_ID ? 'hub' : cwd).replace(/^\/$/, '/home/tyler')
    };
    const drones = [0, 0, 0, 0];
    let theme: TerminalTheme = DEFAULT_THEME;
    const host = {
        alias: 'hollow_moth.3f',
        verify: vi.fn(() => Promise.resolve()),
        get theme() {
            return theme;
        },
        setTheme: vi.fn((next: typeof theme) => void (theme = next)),
        get vitals() {
            return { integrity: 65.6, maxIntegrity: 100, ghost };
        },
        setGhost: vi.fn((next: boolean) => void (ghost = next)),
        intro: vi.fn(),
        resume: vi.fn(),
        get sound() {
            return audio;
        },
        setSound: vi.fn((changes: Partial<typeof audio>) => void Object.assign(audio, changes)),
        show: vi.fn(),
        ping: vi.fn(),
        drones: {
            status: () => drones,
            kill: vi.fn((i: number) => {
                if (drones[i]) return false;
                drones[i] = 25;
                return true;
            })
        },
        services: { status: () => [0, 0, 0, 0, 0], kill: vi.fn(() => true) },
        serviceNames: SERVICES,
        restartSeconds: { drone: 25, service: 20 },
        defaultVolume: 0.7,
        watching: 'dormant',
        provoke: vi.fn(),
        open: vi.fn(),
        history: ['ls', 'cd experience'],
        confirm: (question: string, yes: () => void) => confirm.ask(terminal, question, yes)
    };
    const confirm = new Confirm();
    const audio = { muted: false, volume: 0.7 };
    let ghost = false;
    const shell = new TerminalSession({
        terminal,
        commands: createCommands(terminal, navigate, state, host),
        confirm
    });
    const printed = () => vi.mocked(terminal.print).mock.calls.map(([line]) => line);
    return { terminal, navigate, state, shell, printed, host };
};

describe('shell commands', () => {
    it('help lists every command', async () => {
        const { shell, printed } = setup();
        await shell.exec('help');
        for (const name of [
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
            'history'
        ]) {
            expect(printed().some((line) => line.startsWith(name))).toBe(true);
        }
    });

    it('audio reports, mutes and sets the volume, and rejects nonsense', async () => {
        const { shell, printed, host, terminal } = setup();
        await shell.exec('audio off');
        expect(host.setSound).toHaveBeenLastCalledWith({ muted: true });
        await shell.exec('audio 35');
        expect(host.setSound).toHaveBeenLastCalledWith({ muted: false, volume: 0.35 });
        expect(printed().at(-1)).toBe('audio on .... volume 35');
        await shell.exec('audio 900');
        expect(terminal.error).toHaveBeenLastCalledWith('usage: audio [on|off|0-100]');
    });

    it('volume sets, steps and stays in range', async () => {
        const { shell, printed, host } = setup();
        await shell.exec('volume 95');
        await shell.exec('volume up');
        expect(host.setSound).toHaveBeenLastCalledWith({ muted: false, volume: 1 });
        await shell.exec('volume down');
        expect(printed().at(-1)).toBe('volume [##################--] 90');
    });

    it('settings shows where things stand', async () => {
        const { shell, printed } = setup();
        await shell.exec('settings');
        expect(printed()).toContain('theme ... nexus  (Nexus (default, follows the world))');
        expect(printed()).toContain('volume .. 70');
    });

    it('settings changes the theme, volume and sound, and resets them', async () => {
        const { shell, host } = setup();
        await shell.exec('settings theme catpuccin');
        await shell.exec('settings volume 20');
        await shell.exec('settings sound off');
        expect(host.theme.id).toBe('catppuccin');
        expect(host.sound).toEqual({ muted: true, volume: 0.2 });
        await shell.exec('settings reset');
        expect(host.theme.id).toBe('nexus');
        expect(host.sound).toEqual({ muted: false, volume: 0.7 });
    });

    it.each([
        ['settings colour', "settings: unknown setting: colour (try 'settings')"],
        ['settings constructor', "settings: unknown setting: constructor (try 'settings')"],
        ['settings theme beige', "theme: unknown theme: beige (try 'theme')"],
        ['settings volume loud', 'usage: volume [0-100|up|down]'],
        ['settings reset now', 'usage: settings reset']
    ])('%s is refused', async (line, error) => {
        const { shell, terminal } = setup();
        await shell.exec(line);
        expect(terminal.error).toHaveBeenCalledWith(error);
    });

    it('resume asks before it leaves for the plain resume page, and leaves only on a yes', async () => {
        const { shell, host, printed } = setup();
        await shell.exec('resume');
        expect(host.resume).not.toHaveBeenCalled();
        expect(printed().at(-1)).toMatch(/plain résumé page\? \[y\/N\]/);
        await shell.exec('y');
        expect(host.resume).toHaveBeenCalledOnce();
    });

    it('resume goes nowhere on a no, or on anything that is not a yes, and says it was cancelled', async () => {
        const { shell, host, printed } = setup();
        await shell.exec('resume');
        await shell.exec('n');
        expect(printed().at(-1)).toBe('cancelled.');
        // another command is not an answer: the question is dropped and the command runs
        await shell.exec('resume');
        await shell.exec('pwd');
        expect(printed()).toContain('cancelled.');
        expect(printed().at(-1)).toBe('/home/tyler');
        // and a stray y afterwards is not an answer to anything
        await shell.exec('y');
        expect(host.resume).not.toHaveBeenCalled();
    });

    it('cd ~/resume asks the same question as resume, and is the way out to the plain page', async () => {
        const { shell, host, printed, state } = setup();
        await shell.exec('cd ~/resume');
        expect(host.resume).not.toHaveBeenCalled();
        expect(printed().at(-1)).toMatch(/plain résumé page\? \[y\/N\]/);
        await shell.exec('n');
        expect(host.resume).not.toHaveBeenCalled();
        await shell.exec('cd ~/resume/');
        await shell.exec('y');
        expect(host.resume).toHaveBeenCalledOnce();
        // it is a way out, not a place: where you were is where you are
        expect(state.dir).toBe('/home/tyler');
    });

    it('cd ~/hack is refused here, you are already in the interactive version', async () => {
        const { shell, terminal, host } = setup();
        await shell.exec('cd ~/hack');
        expect(terminal.error).toHaveBeenCalledWith('cd: ~/hack: you are already in the interactive version');
        expect(host.resume).not.toHaveBeenCalled();
    });

    it('ls lists every destination in its owner’s home and marks the one you are in', async () => {
        const { shell, printed } = setup('skills');
        await shell.exec('ls /home/tyler');

        expect(printed()).toHaveLength(LOCATIONS.length - 1);
        expect(printed().find((line) => line.startsWith('skills/'))).toMatch(/<$/);
        expect(printed().some((line) => line.includes('.crew-notes'))).toBe(false);
    });

    it('status reports integrity and ghost mode', async () => {
        const { shell, printed } = setup();
        await shell.exec('status');
        expect(printed()).toEqual(['signal integrity ... 66/100', 'ghost mode ......... off']);
    });

    it('ghost toggles hiding on and off', async () => {
        const { shell, host } = setup();
        await shell.exec('ghost');
        await shell.exec('ghost');
        expect(host.setGhost.mock.calls).toEqual([[true], [false]]);
    });

    it('intro replays the arrival, but only from the hub', async () => {
        const away = setup('skills');
        await away.shell.exec('intro');
        expect(away.host.intro).not.toHaveBeenCalled();
        expect(away.terminal.error).toHaveBeenCalled();

        const home = setup();
        await home.shell.exec('intro');
        expect(home.host.intro).toHaveBeenCalledOnce();
    });

    it('whoami prints the alias', async () => {
        const { shell, printed } = setup();
        await shell.exec('whoami');
        expect(printed()).toEqual(['hollow_moth.3f']);
    });

    it('verify runs the identity scan then confirms', async () => {
        const { shell, host, printed } = setup();
        await shell.exec('verify');
        expect(host.verify).toHaveBeenCalled();
        await vi.waitFor(() => expect(printed()).toContain('identity confirmed: hollow_moth.3f'));
    });

    it('theme lists every theme and marks the active one', async () => {
        const { shell, printed } = setup();
        await shell.exec('theme');
        expect(printed()).toHaveLength(THEMES.length + 1);
        expect(printed()[0]).toMatch(/^nexus .*<$/);
    });

    it('theme <name> switches, and rejects unknown names', async () => {
        const { shell, host, terminal } = setup();
        await shell.exec('theme dracula');
        await shell.exec('theme beige');
        expect(host.theme.id).toBe('dracula');
        expect(host.setTheme).toHaveBeenCalledTimes(1);
        expect(terminal.error).toHaveBeenCalledWith("theme: unknown theme: beige (try 'theme')");
    });

    it('pwd prints the current path', async () => {
        const { shell, printed } = setup('projects');
        await shell.exec('pwd');
        expect(printed()).toEqual(['/home/tyler/projects']);
    });

    it('cd travels to a destination', async () => {
        const { shell, navigate, state, printed } = setup();
        await shell.exec('cd experience');

        expect(navigate).toHaveBeenCalledWith({ from: HUB_ID, to: 'experience' });
        expect(state.cwd).toBe('experience');
        expect(printed()[0]).toContain('/home/tyler/experience');
    });

    it.each(['cd', 'cd ..', 'cd ~', 'cd /'])('%s returns to the hub', async (input) => {
        const { shell, navigate, state } = setup('about');
        await shell.exec(input);
        expect(navigate).toHaveBeenCalledWith({ from: 'about', to: HUB_ID });
        expect(state.cwd).toBe(HUB_ID);
    });

    it('cd to where you already are does not travel', async () => {
        const { shell, navigate, printed } = setup('contact');
        await shell.exec('cd /home/tyler/contact');
        expect(navigate).not.toHaveBeenCalled();
        expect(printed()[0]).toContain('already at /home/tyler/contact');
    });

    it('cd rejects unknown destinations and extra arguments', async () => {
        const { shell, terminal, navigate, state } = setup();
        await shell.exec('cd nowhere');
        await shell.exec('cd about projects');

        expect(terminal.error).toHaveBeenCalledWith("cd: nowhere: no such file or directory (try 'ls')");
        expect(terminal.error).toHaveBeenCalledWith('cd: too many arguments');
        expect(navigate).not.toHaveBeenCalled();
        expect(state.cwd).toBe(HUB_ID);
    });

    it('echo and clear still work', async () => {
        const { shell, terminal, printed } = setup();
        await shell.exec('echo the eye is open');
        await shell.exec('clear');
        expect(printed()).toEqual(['the eye is open']);
        expect(terminal.clear).toHaveBeenCalled();
    });
});

describe('arrivalLines', () => {
    it('prints the path, title and tagline, what is there and how to read it all', () => {
        for (const { id, title, tagline } of LOCATIONS.filter((l) => l.id !== HUB_ID)) {
            const said = arrivalLines(id).join('\n');
            expect(said).toContain(title);
            expect(said).toContain(tagline);
            expect(said).toContain('cat');
        }
    });

    it('never makes anyone hunt for who this is or how to reach them', () => {
        expect(arrivalLines('about').join('\n')).toContain(RESUME.profile.name);
        expect(arrivalLines('about').join('\n')).toContain(RESUME.profile.focus);
        expect(arrivalLines('contact').join('\n')).toContain(RESUME.contact[0].value);
        for (const job of RESUME.experience) expect(arrivalLines('experience').join('\n')).toContain(job.role);
    });

    it('is empty for unknown locations', () => {
        expect(arrivalLines('nowhere')).toEqual([]);
    });
});
