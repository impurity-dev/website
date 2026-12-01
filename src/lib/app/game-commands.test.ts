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
		expect(printed().join('\n')).toContain('walk right');
		shell.exec('walk right');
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

	it('opens the last fight at any time, with whatever is held, and leaves it', () => {
		const { shell, host } = setup();
		shell.exec('blackout');
		expect(host.blackout.snapshot().phase).toBe('door');
		expect(host.blackout.missing).toHaveLength(5);
		shell.exec('blackout exit');
		expect(host.blackout.open).toBe(false);
	});
});
