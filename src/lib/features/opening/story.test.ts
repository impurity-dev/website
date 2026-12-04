import { describe, expect, it, vi } from 'vitest';
import { HUB_ID } from '$lib/content/locations';
import { publish } from '$lib/app/publish';
import { EventBus } from '$lib/core/messaging/bus';
import { CommandBus } from '$lib/core/messaging/command-bus';
import type { WorldCommands, WorldEvents } from '$lib/engine/messages';
import {
	serveWatcher,
	type WatcherCommands,
	type WatcherEvents,
	type WatcherReplies
} from '$lib/features/watcher';
import type { StoryEvents } from './messages';
import { Watcher } from '$lib/features/watcher/watcher';
import { directStory } from './direct';
import { BEATS, LAST_COVER, TIPS, CAUGHT_LINES } from './script';
import { Story } from './story';
import { MERCY, sightAt, SWEEP, SWEEP_PERIOD } from '$lib/features/stealth/sweep';

const wait = (story: Story, seconds: number) => {
	for (let t = 0; t < seconds; t += 0.1) story.tick(0.1);
};

/** Play to the beat named, typing what each asks for. */
const upTo = (story: Story, id: string) => {
	story.begin();
	for (let i = 0; story.snapshot().beat !== id && i < 600; i++) {
		const { command, beat } = story.snapshot();
		if (command) story.command(command);
		// out on the water, do what is suggested; elsewhere, wait
		else if (beat === 'roam') story.command(story.snapshot().suggest!);
		// in the arcade, and straight back out
		else if (beat === 'arcade') story.command('exit');
		else wait(story, 0.5);
	}
};

describe('the opening', () => {
	it('has something to say each time you are caught, until the crew covers for you', () => {
		expect(CAUGHT_LINES).toHaveLength(MERCY);
	});

	it('starts with you free in the street outside, nothing looking, nothing asked', () => {
		const story = new Story();
		story.begin();
		expect(story.snapshot()).toMatchObject({
			beat: 'roam',
			station: 'mouth',
			command: undefined,
			sight: undefined,
			suggest: 'ls'
		});
		expect(story.steps.path()).toEqual(['story:roam', 'outside:mouth']);
		expect(story.command('ls')).toMatchObject({ handled: true, show: true });
		story.command('cd stall');
		expect(story.snapshot()).toMatchObject({ beat: 'roam', station: 'stall' });
		expect(story.command('cd about').error).toMatch(/no route/);
		expect(story.snapshot().look).toBe('shutter');
		expect(story.command('theme nord')).toEqual({ handled: false });
		expect(story.command('mount /dev/x').error).toMatch(/not yet|hold on/);
	});

	it('lets you into the arcade at its door, walk about inside, and back out', () => {
		const story = new Story();
		story.begin();
		story.command('cd arcade');
		expect(story.snapshot()).toMatchObject({ beat: 'roam', station: 'door' });
		story.command('cd arcade');
		expect(story.snapshot()).toMatchObject({ beat: 'arcade', place: 'arcade', inside: 'door' });
		expect(story.steps.path()).toEqual(['story:arcade', 'floor:door']);
		story.command('cd claw');
		expect(story.snapshot()).toMatchObject({ beat: 'arcade', inside: 'claw' });
		// nothing stirs while you are inside
		wait(story, 120);
		expect(story.snapshot().beat).toBe('arcade');
		story.command('cd ..');
		expect(story.snapshot()).toMatchObject({ beat: 'arcade', inside: 'door' });
		story.command('cd ..');
		expect(story.snapshot()).toMatchObject({
			beat: 'stir',
			place: 'hub',
			station: 'door',
			inside: undefined
		});
	});

	it('then something stirs, turns to you, and sees you where you had got to', () => {
		const story = new Story();
		story.begin();
		for (const line of ['cd stall', 'cd arcade', 'cd arcade', 'exit']) story.command(line);
		expect(story.snapshot()).toMatchObject({
			beat: 'stir',
			station: 'door',
			look: 'eye',
			sight: undefined
		});
		wait(story, 4.2);
		expect(story.snapshot()).toMatchObject({ beat: 'notice', station: 'door', sight: 'turning' });
		wait(story, 3.7);
		expect(story.snapshot()).toMatchObject({ beat: 'seen', station: 'door', sight: 'sweeping' });
		wait(story, 5.2);
		expect(story.snapshot()).toMatchObject({ beat: 'rescue', station: 'door', command: 'follow' });
		expect(story.snapshot().message?.who).toBe('vesper');
		story.command('follow');
		expect(story.snapshot()).toMatchObject({ beat: 'safe', place: 'safehouse' });
	});

	it('never leaves you stuck in the street or the arcade if you type nothing', () => {
		const story = new Story();
		story.begin();
		wait(story, 148);
		expect(story.snapshot().beat).toBe('roam');
		wait(story, 3);
		expect(story.snapshot().place).toBe('arcade');
		wait(story, 295);
		expect(story.snapshot().place).toBe('arcade');
		wait(story, 40);
		expect(story.snapshot().place).toBe('safehouse');
	});

	it('walks the whole way from the safehouse, over the cover, to the hub', () => {
		const story = new Story();
		const places: string[] = [];
		story.subscribe((s) => places.push(`${s.place}:${s.station ?? '-'}`));
		upTo(story, 'approach');
		for (let i = 0; i < LAST_COVER; i++) story.command('move');
		expect(story.snapshot()).toMatchObject({ beat: 'arrived', place: 'hub', station: undefined });
		story.command('next');
		expect(story.snapshot()).toMatchObject({ beat: undefined, finished: true });
		expect([...new Set(places)]).toEqual([
			'hub:-',
			'hub:mouth',
			'hub:stall',
			'hub:door',
			'arcade:door',
			'safehouse:-',
			'hub:1',
			'hub:2',
			'hub:3'
		]);
	});

	it('lets real commands run when it asks for them', () => {
		const story = new Story();
		upTo(story, 'look');
		expect(story.command('ls')).toEqual({ handled: false });
		expect(story.snapshot().beat).toBe('check');
		expect(story.command('theme nord')).toEqual({ handled: false });
		expect(story.command('cd skills')).toMatchObject({ handled: true, error: expect.any(String) });
		expect(story.command('dance').error).toContain("waiting for 'status'");
	});

	it.each(BEATS.map((b) => b.id))('can be skipped at %s', (id) => {
		const story = new Story();
		upTo(story, id);
		expect(story.snapshot().beat).toBe(id);
		story.command('skip');
		expect(story.snapshot()).toMatchObject({ finished: true, place: 'hub', station: undefined });
		expect(story.active).toBe(false);
	});

	it('begins once, until reset', () => {
		const story = new Story();
		story.begin();
		story.skip();
		story.begin();
		expect(story.active).toBe(false);
		story.reset();
		story.begin();
		expect(story.snapshot().beat).toBe('roam');
	});
});

describe('the approach', () => {
	it('sweeps: clear, then turning, then on you, and round again', () => {
		expect(sightAt(0)).toBe('clear');
		expect(sightAt(SWEEP.clear + 0.1)).toBe('turning');
		expect(sightAt(SWEEP_PERIOD - 0.1)).toBe('sweeping');
		expect(sightAt(SWEEP_PERIOD + 0.1)).toBe('clear');
	});

	it('catches a move while it is looking, and keeps you where you were', () => {
		const story = new Story();
		const events = vi.fn();
		story.on(events);
		upTo(story, 'approach');
		wait(story, SWEEP.clear + SWEEP.turning + 0.3);
		expect(story.command('move').error).toBe('it saw you move.');
		expect(story.snapshot()).toMatchObject({ station: 1, sight: 'clear' });
		expect(events).toHaveBeenCalledWith('caught');
	});

	it.each([1, 2, 3])('is safe the instant it reads clear again, after %i sweeps', (rounds) => {
		const story = new Story();
		upTo(story, 'approach');
		wait(story, SWEEP_PERIOD * rounds + 0.2);
		expect(story.snapshot().sight).toBe('clear');
		story.command('move');
		expect(story.snapshot().station).toBe(2);
	});

	it('forgives a move made just as it starts to turn', () => {
		const story = new Story();
		upTo(story, 'approach');
		wait(story, SWEEP.clear + 0.3);
		expect(story.snapshot().sight).toBe('turning');
		story.command('move');
		expect(story.snapshot().station).toBe(2);
	});

	it('shows mercy after enough catches', () => {
		const story = new Story();
		upTo(story, 'approach');
		for (let i = 0; i < MERCY; i++) {
			wait(story, SWEEP.clear + SWEEP.turning);
			story.command('move');
		}
		wait(story, SWEEP.clear + SWEEP.turning);
		story.command('move');
		expect(story.snapshot().station).toBe(2);
	});

	it('cannot catch a ghost', () => {
		const story = new Story();
		upTo(story, 'approach');
		wait(story, SWEEP.clear + SWEEP.turning + 0.3);
		story.command('move', true);
		expect(story.snapshot().station).toBe(2);
	});
});

describe('tips', () => {
	it('says each once, only after the opening, and then goes quiet', () => {
		const story = new Story();
		story.begin();
		story.notify('stirring');
		expect(story.snapshot().message?.who).toBe('rig');
		story.skip();
		story.notify('stirring');
		expect(story.snapshot().message).toEqual(TIPS.stirring);
		wait(story, 13);
		expect(story.snapshot().message).toBeUndefined();
		story.notify('stirring');
		expect(story.snapshot().message).toBeUndefined();
	});
});

describe('directStory', () => {
	const setup = () => {
		const story = new Story();
		const watcher = new Watcher({ random: () => 0.5 });
		const bus = new EventBus<WorldEvents & WatcherEvents & StoryEvents>();
		const commands = new CommandBus<WorldCommands & WatcherCommands, WatcherReplies>();
		const goto = vi.fn();
		commands.handle('world.travel', goto);
		// the Watcher answers to what the opening asks of it, over the same channels
		serveWatcher(commands, watcher);
		publish(bus, { watcher, story });
		directStory(story, { events: bus, commands });
		return { story, watcher, bus, goto };
	};

	it('travels between places and has the eye act its part', () => {
		const { story, watcher, goto } = setup();
		story.begin();
		// nothing is looking while you wander
		expect(watcher.snapshot().phase).toBe('dormant');
		for (const line of ['cd stall', 'cd arcade', 'cd arcade', 'exit']) story.command(line);
		wait(story, 4.2);
		expect(watcher.snapshot().phase).toBe('searching');
		wait(story, 3.7);
		expect(watcher.snapshot().phase).toBe('locked');
		wait(story, 6);
		story.command('follow');
		expect(goto).toHaveBeenCalledWith({ from: 'hub', to: 'safehouse' });
		expect(watcher.snapshot().phase).toBe('dormant');
	});

	it('can never trace you, and hands over a full signal', () => {
		const { story, watcher } = setup();
		upTo(story, 'approach');
		for (let i = 0; i < 30; i++) {
			wait(story, SWEEP.clear + 0.5);
			if (story.snapshot().beat === 'approach') story.command('move');
		}
		expect(watcher.snapshot().traced).toBe(false);
		story.skip();
		expect(watcher.snapshot()).toMatchObject({ integrity: 100, phase: 'dormant' });
	});

	it('brings tips when you first go inside, and when you come back', () => {
		const { story, bus } = setup();
		story.begin();
		story.skip();
		bus.emit('world.arrived', { to: 'skills' });
		expect(story.snapshot().message).toEqual(TIPS.realm);
		bus.emit('world.arrived', { to: HUB_ID });
		expect(story.snapshot().message).toEqual(TIPS.home);
	});
});

describe('the log during the opening', () => {
	it('may be folded away and shown, though a link may not be followed', () => {
		const story = new Story();
		story.begin();
		expect(story.command('close')).toEqual({ handled: false });
		expect(story.command('open')).toEqual({ handled: false });
		expect(story.command('open linkedin.url').error).toMatch(/not yet/);
	});
});
