import { describe, expect, it, vi } from 'vitest';
import { walk } from '#lib/content/fs';
import { Confirm } from '#lib/kit/shell/commands/confirm';
import { TerminalSession, type Terminal } from '#lib/kit/shell/session';
import { DEFAULT_THEME } from '#lib/kit/shell/themes/themes';
import { elementFor } from './navigate';
import { createResumeCommands } from './resume-commands';
import { Lab, labWords } from './lab';
import { LabSession } from '#lib/resume/viz';

const setup = () => {
    const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
    const host = {
        show: vi.fn(),
        ping: vi.fn(),
        history: [],
        theme: DEFAULT_THEME,
        setTheme: vi.fn(),
        reveal: vi.fn(),
        log: vi.fn(),
        print: vi.fn(),
        open: vi.fn(),
        hack: vi.fn(),
        landing: vi.fn(),
        confirm: (question: string, yes: () => void) => confirm.ask(terminal, question, yes)
    };
    const confirm = new Confirm();
    // the résumé's shell starts in its owner's home, as on the page
    const state = { cwd: 'hub', dir: '/home/tyler' };
    const lab = new Lab({ session: new LabSession({ seed: 7 }) });
    const commands = createResumeCommands(terminal, state, lab, host);
    const shell = new TerminalSession({ terminal, commands, confirm });
    const run = async (line: string) => {
        vi.mocked(terminal.print).mockClear();
        await shell.exec(line);
        return vi
            .mocked(terminal.print)
            .mock.calls.map(([l]) => l)
            .join('\n');
    };
    return { run, host, state, lab, terminal, commands };
};

describe('the résumé shell', () => {
    it('folds its log away and brings it back', async () => {
        const { run, host } = setup();
        await run('close');
        expect(host.log).toHaveBeenLastCalledWith(false);
        await run('open');
        expect(host.log).toHaveBeenLastCalledWith(true);
    });

    it('moves the page as you move about', async () => {
        const { run, host, state } = setup();
        await run('cd experience');
        expect(host.show).toHaveBeenLastCalledWith('/home/tyler/experience');
        await run('cd oracle');
        expect(state.dir).toBe('/home/tyler/experience/oracle');
        await run('cat role.txt');
        expect(host.show).toHaveBeenLastCalledWith('/home/tyler/experience/oracle', '/home/tyler/experience/oracle/role.txt');
    });

    it('reads and searches the same files as the world', async () => {
        const { run } = setup();
        expect(await run('cat experience/*/highlights.log')).toContain('99.99%+');
        expect(await run('grep kafka /')).toContain('/home/tyler/experience/oracle');
    });

    it('drives the pipeline first, and the platform when named or addressed', async () => {
        const { run, lab } = setup();
        const { city } = lab.session;
        expect(lab.active).toBe('pipeline');
        expect(await run('get nodes')).toContain('mirror-w');
        await run('kill log-a');
        expect(city.world.isUp('log-a')).toBe(false);
        // only the platform has a leader, so that is the one meant
        await run('kill leader');
        expect(lab.active).toBe('platform');
        expect(city.controlLeader()).toBeUndefined();
        expect(await run('get nodes')).toContain('control-a');
        await run('trace');
        expect(lab.active).toBe('pipeline');
        await run('lab platform');
        expect(lab.active).toBe('platform');
    });

    it('plays either system’s scenarios, and shares the words that mean the same', async () => {
        const { run, lab, terminal } = setup();
        const { city } = lab.session;
        await run('scenario bad-rollout');
        expect(lab.active).toBe('platform');
        await run('scenario region-partition');
        expect(lab.active).toBe('pipeline');
        expect(city.world.network.bridgeCut).toBe(true);
        await run('heal');
        expect(city.world.network.bridgeCut).toBe(false);
        expect(await run('status')).toContain('SLO');
        await run('lab platform');
        expect(await run('status')).toContain('control plane');
        await run('kill mars');
        expect(terminal.error).toHaveBeenCalled();
        expect(lab.active).toBe('platform');
    });

    it('hints with the words of whichever system the command belongs to', () => {
        const { lab, commands } = setup();
        const words = labWords(lab);
        expect(words.kill()).toContain('mirror-w');
        expect(words.drain()).toContain('batch-b');
        lab.show('platform');
        expect(words.kill()).toContain('control-b');
        expect(words.safeguard()).toContain('ordering');
        expect(commands.kill.desc).toContain('break it');
    });

    it('cd ~/hack is the same way back, asks the same, and cd ~/resume is refused on this page', async () => {
        const { run, host, terminal } = setup();
        expect(await run('cd ~/hack')).toContain('[y/N]');
        expect(host.hack).not.toHaveBeenCalled();
        await run('y');
        expect(host.hack).toHaveBeenCalledOnce();
        await run('cd ~/resume');
        expect(terminal.error).toHaveBeenCalledWith('cd: ~/resume: you are already on the plain résumé');
    });

    it('does not hack in on a no, or when the next thing typed is a command', async () => {
        const { run, host } = setup();
        await run('hack');
        expect(await run('no')).toBe('cancelled.');
        await run('hack');
        expect(await run('pwd')).toContain('cancelled.');
        expect(host.hack).not.toHaveBeenCalled();
    });

    it('prints, hacks in, and lists all it can do', async () => {
        const { run, host, commands } = setup();
        await run('print');
        expect(await run('hack')).toContain('[y/N]');
        expect(host.hack).not.toHaveBeenCalled();
        await run('yes');
        expect(host.print).toHaveBeenCalled();
        expect(host.hack).toHaveBeenCalled();
        const help = await run('help');
        for (const name of Object.keys(commands)) expect(help).toContain(name);
        expect(Object.keys(commands)).not.toContain('ghost');
    });
});

describe('finding a path on the page', () => {
    const page = new Set(['/', '/home/tyler/experience', '/home/tyler/experience/oracle', '/home/tyler/skills']);
    const find = (path: string) => (page.has(path) ? ({ path } as unknown as Element) : null);
    const found = (path: string) => (elementFor(path, find) as unknown as { path: string }).path;

    it('takes the element for the path, or the nearest above it', () => {
        expect(found('/home/tyler/experience/oracle/role.txt')).toBe('/home/tyler/experience/oracle');
        expect(found('/home/tyler/skills/languages.txt')).toBe('/home/tyler/skills');
        expect(found('/home/tyler/contact/linkedin.url')).toBe('/');
        for (const { path } of walk('/', true)) expect(found(path)).toBeDefined();
    });

    it("leaves for the landing page on cd .. from the page's top directory, asking first", async () => {
        const { run, host, state } = setup();
        expect(state.dir).toBe('/home/tyler');
        const asked = await run('cd ..');
        expect(asked).toMatch(/landing page/);
        // nothing has happened until it is answered yes
        expect(host.landing).not.toHaveBeenCalled();
        expect(state.dir).toBe('/home/tyler');
        await run('y');
        expect(host.landing).toHaveBeenCalledTimes(1);
    });

    it('does not leave if the answer is not yes', async () => {
        const { run, host } = setup();
        await run('cd ..');
        await run('n');
        expect(host.landing).not.toHaveBeenCalled();
    });

    it('moves up as usual from deeper down, and leaves only from the top', async () => {
        const { run, host, state } = setup();
        await run('cd experience');
        await run('cd ..');
        expect(state.dir).toBe('/home/tyler');
        expect(host.landing).not.toHaveBeenCalled();
    });
});
