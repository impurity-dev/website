import { describe, expect, it, vi } from 'vitest';
import { RESUME } from '#lib/content/resume';
import { homePath, inOwnerHome, lookup, realmOf, type FsDir } from '#lib/content/fs';
import { DOWN_SECONDS } from '#lib/kit/watcher/body/drone-fleet';
import { RESTART_SECONDS, SERVICES } from '#lib/kit/watcher/watcher-services';
import { createFsCommands, type SystemHost } from './shell-fs';
import { TerminalSession, type Terminal } from '#lib/kit/shell/session';

const setup = (dir = '/home/tyler', hub?: SystemHost['hub'], denied?: SystemHost['denied']) => {
    const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
    const navigate = vi.fn();
    const state = { cwd: realmOf(dir), dir };
    const drones = [0, 0, 0, 0];
    const down = [0, 0, 0, 0, 0];
    const host: { -readonly [K in keyof SystemHost]: SystemHost[K] } = {
        show: vi.fn(),
        ping: vi.fn(),
        read: vi.fn(),
        log: vi.fn(),
        drones: {
            status: () => drones,
            kill: vi.fn((i: number) => {
                if (drones[i]) return false;
                drones[i] = DOWN_SECONDS;
                return true;
            })
        },
        services: {
            status: () => down,
            kill: vi.fn((i: number) => {
                if (down[i]) return false;
                down[i] = 20;
                return true;
            })
        },
        serviceNames: SERVICES,
        restartSeconds: { drone: DOWN_SECONDS, service: RESTART_SECONDS },
        watching: 'searching',
        provoke: vi.fn(),
        open: vi.fn(),
        history: ['ls', 'cd experience'],
        hub,
        denied
    };
    const shell = new TerminalSession({
        terminal,
        commands: createFsCommands(terminal, navigate, state, host)
    });
    const run = async (line: string) => {
        vi.mocked(terminal.print).mockClear();
        vi.mocked(terminal.error).mockClear();
        await shell.exec(line);
        return vi.mocked(terminal.print).mock.calls.map(([l]) => l);
    };
    const errors = () => vi.mocked(terminal.error).mock.calls.map(([l]) => l);
    return { run, errors, host, state, navigate };
};

describe('the log, shown and folded away', () => {
    it('opens with a bare open, and closes with close', async () => {
        const { run, host, errors } = setup();
        await run('close');
        expect(host.log).toHaveBeenLastCalledWith(false);
        await run('open');
        expect(host.log).toHaveBeenLastCalledWith(true);
        await run('close it');
        expect(errors()).toContain('usage: close');
        expect(host.open).not.toHaveBeenCalled();
    });

    it('still follows a link when open is given one', async () => {
        const { run, host } = setup('/home/tyler/contact');
        const link = (lookup('/home/tyler/contact') as FsDir).children.find((c) => c.kind === 'file' && c.href)!;
        await run(`open ${link.name}`);
        expect(host.open).toHaveBeenCalledOnce();
        expect(host.log).not.toHaveBeenCalled();
    });
});

describe('what has been read', () => {
    it('is the files of the place you are in, and nothing merely listed or searched', async () => {
        const { run, host } = setup('/home/tyler/experience');
        await run('ls');
        await run('grep a');
        expect(host.read).not.toHaveBeenCalled();
        await run('cat README.txt');
        expect(host.read).toHaveBeenLastCalledWith(['/home/tyler/experience/README.txt']);
        await run('cat */highlights.log');
        expect(vi.mocked(host.read!).mock.calls.at(-1)![0].length).toBeGreaterThan(1);
        vi.mocked(host.read!).mockClear();
        // reading from outside is reading, but not being there
        await run('cat /home/tyler/about/profile.txt');
        expect(host.read).not.toHaveBeenCalled();
    });
});

describe('the machine the city runs on', () => {
    const exec = vi.fn((name: 'ls' | 'cat', path: string, long?: boolean) => ({
        lines: [`${name} ${path}${long ? ' long' : ''}`],
        said: ['[CREW] noted']
    }));
    const hub = { owns: (path: string) => /^\/(etc|mnt)(\/|$)/.test(path), exec };

    it('answers ls and cat of its own paths, with the long form, and the crew speaking after', async () => {
        const { run } = setup('/', hub);
        expect(await run('ls /etc')).toEqual(['ls /etc', '[CREW] noted']);
        expect(await run('ls -l /mnt/causeway')).toEqual(['ls /mnt/causeway long', '[CREW] noted']);
        expect(await run('cat /etc/fstab')).toEqual(['cat /etc/fstab', '[CREW] noted']);
        expect(exec).toHaveBeenLastCalledWith('cat', '/etc/fstab', false);
    });

    it('leaves the résumé’s own paths to the résumé', async () => {
        const { run } = setup('/', hub);
        exec.mockClear();
        await run('ls /experience');
        expect(exec).not.toHaveBeenCalled();
    });
});

describe('cd', () => {
    it('travels into a place, then moves about inside it without travelling again', async () => {
        const { run, state, navigate, host } = setup();
        await run('cd experience');
        expect(navigate).toHaveBeenCalledExactlyOnceWith({ from: 'hub', to: 'experience' });
        const said = await run('cd oracle');
        expect(state).toEqual({ cwd: 'experience', dir: '/home/tyler/experience/oracle' });
        expect(navigate).toHaveBeenCalledOnce();
        expect(host.show).toHaveBeenLastCalledWith('/home/tyler/experience/oracle');
        expect(said.join()).toContain('highlights.log');
    });

    it('goes straight to a deep path, and back up a level at a time', async () => {
        const { run, state, navigate } = setup();
        await run('cd experience/oracle');
        expect(navigate).toHaveBeenCalledWith({ from: 'hub', to: 'experience' });
        await run('cd ..');
        expect(state.dir).toBe('/home/tyler/experience');
        await run('cd ..');
        expect(state).toEqual({ cwd: 'hub', dir: '/home/tyler' });
        await run('cd');
        expect(state.dir).toBe(homePath());
    });

    it('takes a place by its full path from anywhere, never by its bare name', async () => {
        const { run, state, errors } = setup('/home/tyler/experience/oracle');
        await run('cd skills');
        expect(errors()[0]).toContain('no such file or directory');
        expect(state.dir).toBe('/home/tyler/experience/oracle');
        await run('cd /home/tyler/skills');
        expect(state.dir).toBe('/home/tyler/skills');
        await run('cd ~tyler/about');
        expect(state.dir).toBe('/home/tyler/about');
    });

    it('says Permission denied, as Linux does, of what may not be read yet', async () => {
        const { run, state, errors, navigate } = setup('/', undefined, inOwnerHome);
        await run('cd /home/tyler/skills');
        expect(errors().at(-1)).toBe('bash: cd: /home/tyler/skills: Permission denied');
        expect(state.dir).toBe('/');
        expect(navigate).not.toHaveBeenCalled();
        await run('ls /home/tyler');
        expect(errors().at(-1)).toBe("ls: cannot open directory '/home/tyler': Permission denied");
        await run('cat /home/tyler/about/profile.txt');
        expect(errors().at(-1)).toBe('cat: /home/tyler/about/profile.txt: Permission denied');
        // what is round it still lists, and searching goes round it, saying so
        expect(await run('ls /home')).toContain('tyler/');
        const found = await run('find profile');
        expect(found).toContain("find: '/home/tyler': Permission denied");
        expect(found.join(' ')).not.toContain('profile.txt');
        const tree = await run('tree /home');
        expect(tree.join('\n')).toContain('tyler/  [error opening dir]');
        expect(tree.join('\n')).not.toContain('about/');
    });

    it('will not enter a file', async () => {
        const { run, errors } = setup('/home/tyler/experience/oracle');
        await run('cd role.txt');
        expect(errors()[0]).toContain('not a directory');
    });
});

describe('looking', () => {
    it('ls lists a vault, and what it lists lights up', async () => {
        const { run, host } = setup('/home/tyler/experience/oracle');
        expect(await run('ls')).toEqual(['role.txt', 'highlights.log', 'details.log']);
        expect(host.ping).toHaveBeenLastCalledWith(expect.arrayContaining(['/home/tyler/experience/oracle/role.txt']));
    });

    it('ls -a turns up what hides, and tells the world', async () => {
        const { run, host } = setup('/home/tyler/experience');
        expect(await run('ls')).not.toContain('.note');
        expect(await run('ls -a')).toContain('.note');
        expect(host.ping).toHaveBeenLastCalledWith(expect.arrayContaining(['/home/tyler/experience/.note']));
    });

    it('cat reads a file and opens it in the world', async () => {
        const { run, host } = setup('/home/tyler/experience/oracle');
        const said = await run('cat highlights.log');
        for (const h of RESUME.experience[0].highlights) expect(said).toContain(`+ ${h}`);
        expect(host.show).toHaveBeenLastCalledWith('/home/tyler/experience/oracle', '/home/tyler/experience/oracle/highlights.log');
    });

    it('cat with a star reads every record, so nothing needs hunting for', async () => {
        const { run, host } = setup('/home/tyler/experience');
        const said = (await run('cat */highlights.log')).join('\n');
        for (const job of RESUME.experience) {
            for (const h of job.highlights) expect(said).toContain(h);
        }
        expect(host.show).not.toHaveBeenCalled();
        expect(host.ping).toHaveBeenCalled();
    });

    it('cat does not move the world for a file somewhere else', async () => {
        const { run, host } = setup('/home/tyler');
        await run('cat experience/oracle/role.txt');
        expect(host.show).not.toHaveBeenCalled();
        expect(host.ping).not.toHaveBeenCalled();
    });

    it('tree draws what is below', async () => {
        const { run } = setup('/home/tyler/experience');
        const said = await run('tree');
        expect(said[0]).toBe('/home/tyler/experience');
        expect(said.some((l) => l.includes('├─ oracle/'))).toBe(true);
        expect(said.some((l) => l.includes('.note'))).toBe(false);
    });

    it('find searches names, hidden ones included', async () => {
        const { run } = setup();
        expect(await run('find trace')).toEqual([expect.stringContaining('/.trace')]);
        expect(await run('find zzz')).toEqual(['nothing by that name']);
    });

    it('grep searches inside every file, without looking in hidden ones', async () => {
        const { run, host } = setup();
        const said = await run('grep kafka');
        expect(said.length).toBeGreaterThan(1);
        expect(said.every((l) => l.toLowerCase().includes('kafka') && !l.includes('/.'))).toBe(true);
        expect(host.ping).toHaveBeenCalled();
    });
});

describe('processes', () => {
    it('ps shows only your own; sudo ps aux shows the Watcher and its drones', async () => {
        const { run } = setup();
        const mine = (await run('ps')).join('\n');
        expect(mine).toMatch(/bash/);
        expect(mine).not.toMatch(/watcher/);
        expect(mine).toContain('sudo ps aux');
        const said = (await run('sudo ps aux')).join('\n');
        expect(said).toMatch(/1\s+watcher\s+searching/);
        expect(said).toMatch(/104\s+drone\.3\s+flying/);
    });

    it('refuses to kill without sudo, as Linux does, and says how to ask', async () => {
        const { run, errors, host } = setup();
        const said = await run('kill drone.1');
        expect(errors()[0]).toBe('kill: (drone.1) - Operation not permitted');
        expect(said.join(' ')).toContain('sudo kill drone.1');
        expect(host.drones.kill).not.toHaveBeenCalled();
    });

    it.each(['sudo kill drone.1', 'sudo kill 102', 'sudo kill -9 102', 'sudo -E kill 102'])('%s takes a drone down', async (line) => {
        const { run, host } = setup();
        await run(line);
        expect(host.drones.kill).toHaveBeenCalledWith(1);
        expect(host.provoke).toHaveBeenCalled();
        expect((await run('sudo ps aux')).join('\n')).toMatch(/drone\.1\s+down/);
    });

    it.each(['sudo kill svc.skills', 'sudo kill skills', 'sudo kill 204'])('%s takes a service down, and says the gate still opens', async (line) => {
        const { run, host } = setup();
        expect((await run(line)).join('\n')).toContain('still opens');
        expect(host.services.kill).toHaveBeenCalledWith(3);
        expect((await run('sudo ps aux')).join('\n')).toMatch(/204\s+svc\.skills\s+down/);
    });

    it('cannot kill the Watcher, even as root, but it feels you try', async () => {
        const { run, errors, host } = setup();
        await run('sudo kill watcher');
        expect(errors()[0]).toBe('sudo: watcher is not in the sudoers file. This incident will be reported.');
        expect(host.provoke).toHaveBeenCalled();
        expect(host.drones.kill).not.toHaveBeenCalled();
    });

    it('refuses what is not running, or already down', async () => {
        const { run, errors } = setup();
        await run('sudo kill 999');
        expect(errors()[0]).toContain('no such process');
        await run('sudo kill drone.0');
        await run('sudo kill drone.0');
        expect(errors()[0]).toContain('already down');
    });

    it('pkill and killall take down every drone or service of a name, as root, never the Watcher', async () => {
        const { run, errors, host } = setup();
        await run('pkill drone');
        expect(errors()[0]).toBe('pkill: (drone) - Operation not permitted');
        const said = (await run('sudo pkill drone')).join(' ');
        expect(said).toMatch(/pkill: 4 terminated/);
        expect(host.drones.kill).toHaveBeenCalledTimes(4);
        await run('sudo killall svc.skills');
        expect(host.services.kill).toHaveBeenCalledWith(3);
        await run('sudo pkill husk');
        expect(errors()[0]).toBe('pkill: husk: no process found');
        await run('sudo pkill watcher');
        expect(errors()[0]).toMatch(/not in the sudoers file/);
    });

    it('will not sudo before the grant, nor run what is not a command', async () => {
        const { run, errors, host } = setup();
        host.sudoer = false;
        const said = await run('sudo kill drone.1');
        expect(errors()[0]).toBe('visitor is not in the sudoers file.');
        expect(said.join(' ')).toMatch(/counter/);
        expect(host.drones.kill).not.toHaveBeenCalled();
        await run('sudo');
        expect(errors().at(-1)).toBe('usage: sudo <command>');
        await run('sudo frobnicate');
        expect(errors().at(-1)).toBe('sudo: frobnicate: command not found');
    });

    it('draws what is running as a tree, and the busiest first, once they are learned', async () => {
        const { run, errors, host } = setup();
        const tree = (await run('pstree')).join('\n');
        expect(tree).toMatch(/watcher─┬─drone\.0\(101\)/);
        expect(tree).toMatch(/cluster─┬─svc\./);
        expect(tree).toMatch(/bash\(7001\)/);
        const top = await run('top');
        expect(top[2]).toMatch(/^1\s+100\.0\s+watcher/);
        host.knows = () => false;
        await run('top');
        expect(errors().at(-1)).toBe('top: command not found');
        await run('pstree');
        expect(errors().at(-1)).toBe('pstree: command not found');
    });
});

describe('the rest', () => {
    it('man explains, open follows only links, history remembers', async () => {
        const { run, errors, host } = setup('/home/tyler/contact');
        expect((await run('man kill'))[0]).toContain('kill');
        expect((await run('man sudo')).join(' ')).toMatch(/just-in-time grant/);
        // the safehouse's drill asks for this one
        expect((await run('man ghost')).join(' ')).toMatch(/Watcher in the Rain cannot challenge you/);
        await run('man toString');
        expect(errors()[0]).toContain('no entry');
        await run('open linkedin.url');
        expect(host.open).toHaveBeenCalledWith(RESUME.contact[0].href);
        await run('open /home/tyler/about/profile.txt');
        expect(errors()[0]).toContain('not a link');
        expect((await run('history'))[1]).toContain('cd experience');
    });
});
