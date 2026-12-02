import { describe, expect, it, vi } from 'vitest';
import { createExperience } from './director';
import { Blackout } from '$lib/features/blackout/game';
import { Story } from '$lib/features/opening/story';
import { Watcher } from '$lib/features/watcher/watcher';
import { TerminalManager, type Terminal } from '$lib/features/terminal/terminal';
import { createCollection } from '$lib/features/rewards/collection';
import { createGameCommands } from './game-commands';
import { Hunt } from '$lib/features/search/hunt';

const setup = (location = 'hub') => {
	const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
	const parts = {
		story: new Story(),
		watcher: new Watcher(),
		hunt: new Hunt(),
		collection: createCollection(),
		blackout: new Blackout()
	};
	// into the world, with the opening behind us: where the shell is used
	const experience = createExperience(parts);
	experience.choose();
	experience.booted();
	experience.grant('neo');
	experience.messages.events.emit('world.ready', {});
	parts.story.skip();
	const host = {
		...parts,
		commands: experience.messages.commands,
		location: () => location,
		toHub: vi.fn(),
		ghost: () => false
	};
	host.collection.reset();
	const shell = new TerminalManager({ terminal, commands: createGameCommands(terminal, host) });
	const printed = () => vi.mocked(terminal.print).mock.calls.map(([line]) => line);
	return { terminal, host, shell, printed };
};

describe('the game from the shell', () => {
	it('searches a district by typing', () => {
		const { shell, host, printed } = setup();
		shell.exec('hunt experience');
		expect(host.toHub).toHaveBeenCalled();
		expect(printed().join('\n')).toContain('walk edge');
		shell.exec('walk edge');
		expect(host.hunt.snapshot().step).toBe(1);
	});

	it('takes what a place holds, showing the résumé lines behind it', () => {
		const { shell, host, printed, terminal } = setup('experience');
		shell.exec('take');
		expect(host.collection.held()).toEqual(['lens']);
		expect(printed().some((line) => line.startsWith('  - '))).toBe(true);
		shell.exec('take');
		expect(terminal.error).toHaveBeenCalledWith('take: you already have THE LENS');
	});

	it('runs the control plane: cordon, rebalance, slots and jobs', () => {
		const { shell, printed, terminal } = setup();
		shell.exec('slots');
		expect(printed().join('\n')).toMatch(/shard 0: slots/);
		shell.exec('rebalance 99 1');
		expect(terminal.error).toHaveBeenCalled();
		shell.exec('rebalance one two');
		expect(terminal.error).toHaveBeenCalledWith('usage: rebalance [<slot> <shard>]');
		shell.exec('jobs');
		shell.exec('cordon');
		expect(terminal.error).toHaveBeenCalledWith('usage: cordon <machine>');
	});

	it('shows the machines, the log, and follows a request as it goes', async () => {
		vi.useFakeTimers();
		const { shell, printed } = setup();
		shell.exec('top');
		expect(printed().join('\n')).toMatch(/machines/);
		shell.exec('logs');
		shell.exec('trace');
		expect(printed().at(-1)).toMatch(/following request/);
		vi.useRealTimers();
	});

	it('walks the visitor by typing: go, stop, run, and enter only at a door', () => {
		const { shell, printed, terminal } = setup();
		// the causeway is under the water until its puzzle is solved
		shell.exec('go edge');
		expect(vi.mocked(terminal.error).mock.calls.at(-1)![0]).toMatch(/under the water/);
		shell.exec('skip puzzle');
		expect(printed().join('\n')).toMatch(/skipped/);
		shell.exec('go edge');
		expect(printed().at(-1)).toMatch(/set off for edge/);
		shell.exec('stop');
		expect(printed().at(-1)).toMatch(/you stop/);
		shell.exec('run');
		expect(printed().at(-1)).toBe('you break into a run.');
		shell.exec('enter');
		expect(terminal.error).toHaveBeenCalledWith('enter: there is no door here.');
		shell.exec('run nowhere');
		expect(terminal.error).toHaveBeenCalledWith("run: no place called 'nowhere'");
		shell.exec('run one two');
		expect(terminal.error).toHaveBeenCalledWith('usage: run [place]');
	});

	it('solves the causeway by working the machine: log, disks, mount', () => {
		const { shell, printed, terminal } = setup();
		shell.exec('lsblk');
		expect(printed().join('\n')).toMatch(/causeway\s+2G/);
		shell.exec('hint');
		expect(printed().at(-1)).toMatch(/lsblk/);
		shell.exec('mount /dev/nowhere /mnt/causeway');
		expect(vi.mocked(terminal.error).mock.calls.at(-1)![0]).toMatch(/does not exist/);
		shell.exec('mount /mnt/causeway');
		expect(printed().join('\n')).toMatch(/tiles are coming up/);
		shell.exec('go edge');
		expect(printed().at(-1)).toMatch(/set off for edge/);
		shell.exec('skip');
		expect(vi.mocked(terminal.error).mock.calls.at(-1)![0]).toBe('usage: skip puzzle');
	});

	it('opens the last fight at any time, with whatever is held, and leaves it', () => {
		const { shell, host } = setup();
		shell.exec('blackout');
		expect(host.blackout.snapshot().phase).toBe('door');
		expect(host.blackout.missing).toHaveLength(5);
		shell.exec('blackout exit');
		expect(host.blackout.open).toBe(false);
	});
});
