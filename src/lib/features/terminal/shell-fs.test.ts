import { describe, expect, it, vi } from 'vitest';
import { RESUME } from '$lib/content/resume';
import { lookup, type FsDir } from '$lib/content/fs';
import { DOWN_SECONDS } from '$lib/features/watcher/fleet';
import { RESTART_SECONDS, SERVICES } from '$lib/features/watcher/services';
import { createFsCommands, type SystemHost } from './shell-fs';
import { TerminalManager, type Terminal } from './terminal';

const setup = (dir = '/', hub?: SystemHost['hub']) => {
	const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
	const navigate = vi.fn();
	const state = { cwd: dir.split('/')[1] || 'hub', dir };
	const drones = [0, 0, 0, 0];
	const down = [0, 0, 0, 0, 0];
	const host: SystemHost = {
		show: vi.fn(),
		ping: vi.fn(),
		read: vi.fn(),
		log: vi.fn(),
		drones: () => drones,
		killDrone: vi.fn((i: number) => {
			if (drones[i]) return false;
			drones[i] = DOWN_SECONDS;
			return true;
		}),
		services: () => down,
		killService: vi.fn((i: number) => {
			if (down[i]) return false;
			down[i] = 20;
			return true;
		}),
		serviceNames: SERVICES,
		restartSeconds: { drone: DOWN_SECONDS, service: RESTART_SECONDS },
		watching: () => 'searching',
		provoke: vi.fn(),
		open: vi.fn(),
		history: () => ['ls', 'cd experience'],
		hub
	};
	const shell = new TerminalManager({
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
		const { run, host } = setup('/contact');
		const link = (lookup('/contact') as FsDir).children.find((c) => c.kind === 'file' && c.href)!;
		await run(`open ${link.name}`);
		expect(host.open).toHaveBeenCalledOnce();
		expect(host.log).not.toHaveBeenCalled();
	});
});

describe('what has been read', () => {
	it('is the files of the place you are in, and nothing merely listed or searched', async () => {
		const { run, host } = setup('/experience');
		await run('ls');
		await run('grep a');
		expect(host.read).not.toHaveBeenCalled();
		await run('cat README.txt');
		expect(host.read).toHaveBeenLastCalledWith(['/experience/README.txt']);
		await run('cat */highlights.log');
		expect(vi.mocked(host.read!).mock.calls.at(-1)![0].length).toBeGreaterThan(1);
		vi.mocked(host.read!).mockClear();
		// reading from outside is reading, but not being there
		await run('cat /about/profile.txt');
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
		expect(state).toEqual({ cwd: 'experience', dir: '/experience/oracle' });
		expect(navigate).toHaveBeenCalledOnce();
		expect(host.show).toHaveBeenLastCalledWith('/experience/oracle');
		expect(said.join()).toContain('highlights.log');
	});

	it('goes straight to a deep path, and back up a level at a time', async () => {
		const { run, state, navigate } = setup();
		await run('cd experience/oracle');
		expect(navigate).toHaveBeenCalledWith({ from: 'hub', to: 'experience' });
		await run('cd ..');
		expect(state.dir).toBe('/experience');
		await run('cd ..');
		expect(state).toEqual({ cwd: 'hub', dir: '/' });
	});

	it('still takes a place by name from anywhere', async () => {
		const { run, state } = setup('/experience/oracle');
		await run('cd skills');
		expect(state.dir).toBe('/skills');
	});

	it('will not enter a file', async () => {
		const { run, errors } = setup('/experience/oracle');
		await run('cd role.txt');
		expect(errors()[0]).toContain('not a directory');
	});
});

describe('looking', () => {
	it('ls lists a vault, and what it lists lights up', async () => {
		const { run, host } = setup('/experience/oracle');
		expect(await run('ls')).toEqual(['role.txt', 'highlights.log', 'details.log']);
		expect(host.ping).toHaveBeenLastCalledWith(
			expect.arrayContaining(['/experience/oracle/role.txt'])
		);
	});

	it('ls -a turns up what hides, and tells the world', async () => {
		const { run, host } = setup('/experience');
		expect(await run('ls')).not.toContain('.note');
		expect(await run('ls -a')).toContain('.note');
		expect(host.ping).toHaveBeenLastCalledWith(expect.arrayContaining(['/experience/.note']));
	});

	it('cat reads a file and opens it in the world', async () => {
		const { run, host } = setup('/experience/oracle');
		const said = await run('cat highlights.log');
		for (const h of RESUME.experience[0].highlights) expect(said).toContain(`+ ${h}`);
		expect(host.show).toHaveBeenLastCalledWith(
			'/experience/oracle',
			'/experience/oracle/highlights.log'
		);
	});

	it('cat with a star reads every record, so nothing needs hunting for', async () => {
		const { run, host } = setup('/experience');
		const said = (await run('cat */highlights.log')).join('\n');
		for (const job of RESUME.experience) {
			for (const h of job.highlights) expect(said).toContain(h);
		}
		expect(host.show).not.toHaveBeenCalled();
		expect(host.ping).toHaveBeenCalled();
	});

	it('cat does not move the world for a file somewhere else', async () => {
		const { run, host } = setup('/');
		await run('cat experience/oracle/role.txt');
		expect(host.show).not.toHaveBeenCalled();
		expect(host.ping).not.toHaveBeenCalled();
	});

	it('tree draws what is below', async () => {
		const { run } = setup('/experience');
		const said = await run('tree');
		expect(said[0]).toBe('/experience');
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
	it('ps shows the Watcher and its drones', async () => {
		const { run } = setup();
		const said = (await run('ps')).join('\n');
		expect(said).toMatch(/1\s+watcher\s+searching/);
		expect(said).toMatch(/104\s+drone\.3\s+flying/);
	});

	it.each(['kill drone.1', 'kill 102', 'kill -9 102'])('%s takes a drone down', async (line) => {
		const { run, host } = setup();
		await run(line);
		expect(host.killDrone).toHaveBeenCalledWith(1);
		expect(host.provoke).toHaveBeenCalled();
		expect((await run('ps')).join('\n')).toMatch(/drone\.1\s+down/);
	});

	it.each(['kill svc.skills', 'kill skills', 'kill 204'])(
		'%s takes a service down, and says the gate still opens',
		async (line) => {
			const { run, host } = setup();
			expect((await run(line)).join('\n')).toContain('still opens');
			expect(host.killService).toHaveBeenCalledWith(3);
			expect((await run('ps')).join('\n')).toMatch(/204\s+svc\.skills\s+down/);
		}
	);

	it('cannot kill the Watcher, but it feels you try', async () => {
		const { run, errors, host } = setup();
		await run('kill watcher');
		expect(errors()[0]).toContain('not permitted');
		expect(host.provoke).toHaveBeenCalled();
		expect(host.killDrone).not.toHaveBeenCalled();
	});

	it('refuses what is not running, or already down', async () => {
		const { run, errors } = setup();
		await run('kill 999');
		expect(errors()[0]).toContain('no such process');
		await run('kill drone.0');
		await run('kill drone.0');
		expect(errors()[0]).toContain('already down');
	});
});

describe('the rest', () => {
	it('man explains, open follows only links, history remembers', async () => {
		const { run, errors, host } = setup('/contact');
		expect((await run('man kill'))[0]).toContain('kill');
		await run('man toString');
		expect(errors()[0]).toContain('no entry');
		await run('open linkedin.url');
		expect(host.open).toHaveBeenCalledWith(RESUME.contact[0].href);
		await run('open /about/profile.txt');
		expect(errors()[0]).toContain('not a link');
		expect((await run('history'))[1]).toContain('cd experience');
	});
});
