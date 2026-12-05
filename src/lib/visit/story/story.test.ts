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
} from '$lib/kit/watcher';
import type { OpeningEvents, StoryEvents } from './messages';
import { Watcher } from '$lib/kit/watcher/watcher';
import { directStory } from './direct';
import { BEATS, LAST_COVER, TIPS, CAUGHT_LINES } from './script';
import { Story, type StoryFact } from './story';
import { MERCY, sightAt, SWEEP, SWEEP_PERIOD } from '$lib/kit/stealth/sweep';

/** Type a line, and hear what the opening told the world about it. */
const type = (story: Story, line: string, unseen = false) => {
	const facts: StoryFact[] = [];
	const off = story.onFact((fact) => facts.push(fact));
	const reply = story.command(line, unseen);
	off();
	const said = facts.flatMap((f) => (f.type === 'said' ? [f] : []));
	return {
		reply,
		facts,
		lines: said.flatMap((f) => f.lines),
		error: said.find((f) => f.error)?.error,
		shown: said.some((f) => f.show)
	};
};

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
			command: undefined,
			sight: undefined,
			suggest: 'ls'
		});
		expect(story.where()).toMatchObject({ place: 'hub', station: 'mouth' });
		expect(story.steps.path()).toEqual(['story:roam', 'street:mouth']);
		expect(type(story, 'ls')).toMatchObject({ reply: { handled: true }, shown: true });
		// walking is told, and so is where the eyes go
		const walked = type(story, 'cd stall');
		expect(walked.facts).toContainEqual({ type: 'stood', place: 'hub', station: 'stall' });
		expect(story.where().station).toBe('stall');
		const refused = type(story, 'cd about');
		expect(refused.error).toMatch(/no route/);
		expect(refused.facts).toContainEqual({ type: 'regarded', place: 'hub', thing: 'shutter' });
		expect(story.where().regard).toBe('shutter');
		expect(type(story, 'theme nord').reply).toEqual({ handled: false });
		expect(type(story, 'mount /dev/x').error).toMatch(/not yet|hold on/);
	});

	it('lets you into the arcade at its door, walk about inside, and back out', () => {
		const story = new Story();
		story.begin();
		story.command('cd arcade');
		expect(story.snapshot().beat).toBe('roam');
		expect(story.where().station).toBe('door');
		const inside = type(story, 'cd arcade');
		expect(story.snapshot()).toMatchObject({ beat: 'arcade', place: 'arcade' });
		expect(inside.facts).toContainEqual({ type: 'travelled', from: 'hub', to: 'arcade' });
		expect(inside.facts).toContainEqual({ type: 'stood', place: 'arcade', station: 'door' });
		expect(story.steps.path()).toEqual([
			'story:arcade',
			'arcade:door',
			'lessons:look',
			'puzzle:list'
		]);
		story.command('cd claw');
		expect(story.where()).toMatchObject({ place: 'arcade', station: 'claw' });
		// nothing stirs while you are inside
		wait(story, 120);
		expect(story.snapshot().beat).toBe('arcade');
		story.command('cd ..');
		expect(story.where()).toMatchObject({ place: 'arcade', station: 'door' });
		const out = type(story, 'cd ..');
		expect(story.snapshot()).toMatchObject({ beat: 'stir', place: 'hub' });
		expect(story.where().station).toBe('door');
		expect(out.facts).toContainEqual({ type: 'travelled', from: 'arcade', to: 'hub' });
	});

	it('has VESPER speak at the rescue in the attendant’s own words, and own up to them after', () => {
		const rescue = BEATS.find((b) => b.id === 'rescue')!;
		const safe = BEATS.find((b) => b.id === 'safe')!;
		expect(rescue.who).toBe('vesper');
		expect(rescue.text).toMatch(/^Can I help\? Free play/);
		expect(safe.text).toMatch(/over the speakers/);
		// and what the attendant says at the bell is the same
		const story = new Story();
		story.begin();
		story.command('cd arcade');
		story.command('cd arcade');
		story.command('cd counter');
		story.command('use bell');
		expect(story.snapshot().message).toMatchObject({
			who: 'attendant',
			text: expect.stringMatching(/^Can I help\?/)
		});
	});

	it('runs QUORUM’s clock on the story’s time, shows the vote on the visor, and none under reduced motion', () => {
		const story = new Story();
		story.begin();
		story.command('cd arcade');
		story.command('cd arcade');
		story.command('cd row');
		story.command('play quorum');
		expect(story.snapshot().arcade?.vote?.left).toBe(20);
		wait(story, 5);
		expect(story.snapshot().arcade?.vote?.left).toBeCloseTo(15, 0);
		wait(story, 20);
		expect(story.snapshot().arcade?.vote).toBeUndefined();
		const calm = new Story();
		calm.motion(true);
		calm.begin();
		calm.command('cd arcade');
		calm.command('cd arcade');
		calm.command('cd row');
		calm.command('play quorum');
		wait(calm, 60);
		expect(calm.snapshot().arcade?.vote).toEqual({ phrase: expect.any(String), left: undefined });
	});

	it('tells the world of the arcade’s tells and what is noticed there, and knows the alias', () => {
		const story = new Story();
		story.call('void_saint.e1');
		story.begin();
		story.command('cd arcade');
		story.command('cd arcade');
		story.command('skip lesson');
		story.command('cd wall');
		const board = type(story, 'cat scores');
		expect(board.facts).toContainEqual({ type: 'glimpsed', tell: 'scores' });
		expect(board.lines.join(' ')).toContain('VOID_SAINT.E1');
		story.command('look scores');
		const twice = type(story, 'look scores');
		expect(twice.facts).toContainEqual({ type: 'noticed', hidden: 'scores-initials' });
		// on the bus as the arcade's own events
		const events = new EventBus<Record<string, unknown>>();
		const heard: unknown[] = [];
		events.on('arcade.noticed', (e) => heard.push(e));
		const off = publish(events as never, { story });
		story.command('cd claw');
		story.command('look claw');
		story.command('look claw');
		off();
		expect(heard).toEqual([{ hidden: 'claw-pile' }]);
	});

	it('has the attendant teach in the arcade, a ticket at a time, and the visor shows it', () => {
		const story = new Story();
		story.begin();
		story.command('cd arcade');
		story.command('cd arcade');
		expect(story.snapshot().message).toMatchObject({ who: 'attendant' });
		expect(story.snapshot().arcade).toEqual({ tickets: 0, learned: 0, of: 6, carried: [] });
		const looked = type(story, 'look doors');
		expect(story.snapshot().arcade?.tickets).toBe(1);
		expect(looked.facts).toContainEqual({
			type: 'acted',
			deed: { verb: 'clear', thing: 'look', detail: 1 }
		});
		expect(story.snapshot().arcade).toMatchObject({ tickets: 1, learned: 1 });
		expect(story.snapshot().message?.who).toBe('attendant');
		story.command('cd change');
		story.command('use changer');
		story.command('take token');
		expect(story.snapshot().arcade?.carried).toEqual(['token ×1']);
		// Tab's help reaches the lessons
		story.command('cd row');
		story.command('play packet-run', false, 'tab');
		expect(story.snapshot().arcade?.learned).toBe(2);
		// out of the arcade, nothing on the visor
		story.command('exit');
		expect(story.snapshot().arcade).toBeUndefined();
	});

	it('then something stirs, turns to you, and sees you where you had got to', () => {
		const story = new Story();
		story.begin();
		for (const line of ['cd stall', 'cd arcade', 'cd arcade', 'exit']) story.command(line);
		expect(story.snapshot()).toMatchObject({ beat: 'stir', sight: undefined });
		expect(story.where()).toMatchObject({ station: 'door', regard: 'eye' });
		wait(story, 4.2);
		expect(story.snapshot()).toMatchObject({ beat: 'notice', sight: 'turning' });
		wait(story, 3.7);
		expect(story.snapshot()).toMatchObject({ beat: 'seen', sight: 'sweeping' });
		wait(story, 5.2);
		expect(story.snapshot()).toMatchObject({ beat: 'rescue', command: 'follow' });
		expect(story.where().station).toBe('door');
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
		wait(story, 595);
		expect(story.snapshot().place).toBe('arcade');
		wait(story, 40);
		expect(story.snapshot().place).toBe('safehouse');
	});

	it('walks the whole way from the safehouse, over the cover, to the hub', () => {
		const story = new Story();
		const places: string[] = [];
		story.onFact((f) => {
			if (f.type === 'stood') places.push(`${f.place}:${f.station ?? '-'}`);
		});
		upTo(story, 'approach');
		for (let i = 0; i < LAST_COVER; i++) story.command('move');
		expect(story.snapshot()).toMatchObject({ beat: 'arrived', place: 'hub' });
		expect(story.where().station).toBeUndefined();
		story.command('next');
		expect(story.snapshot()).toMatchObject({ beat: undefined, finished: true });
		expect([...new Set(places)]).toEqual([
			'hub:mouth',
			'hub:stall',
			'hub:door',
			'arcade:door',
			'safehouse:-',
			'hub:1',
			'hub:2',
			'hub:3',
			// arrived: the hub's own view
			'hub:-'
		]);
	});

	it('lets real commands run when it asks for them', () => {
		const story = new Story();
		upTo(story, 'look');
		expect(story.command('ls')).toEqual({ handled: false });
		expect(story.snapshot().beat).toBe('check');
		expect(story.command('theme nord')).toEqual({ handled: false });
		expect(type(story, 'cd skills')).toMatchObject({
			reply: { handled: true },
			error: expect.any(String)
		});
		expect(type(story, 'dance').error).toContain("waiting for 'status'");
	});

	it.each(BEATS.map((b) => b.id))('can be skipped at %s', (id) => {
		const story = new Story();
		upTo(story, id);
		expect(story.snapshot().beat).toBe(id);
		story.command('skip');
		expect(story.snapshot()).toMatchObject({ finished: true, place: 'hub' });
		expect(story.where().station).toBeUndefined();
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
		expect(type(story, 'move').error).toBe('it saw you move.');
		expect(story.snapshot().sight).toBe('clear');
		expect(story.where().station).toBe(1);
		expect(events).toHaveBeenCalledWith('caught');
	});

	it.each([1, 2, 3])('is safe the instant it reads clear again, after %i sweeps', (rounds) => {
		const story = new Story();
		upTo(story, 'approach');
		wait(story, SWEEP_PERIOD * rounds + 0.2);
		expect(story.snapshot().sight).toBe('clear');
		story.command('move');
		expect(story.where().station).toBe(2);
	});

	it('forgives a move made just as it starts to turn', () => {
		const story = new Story();
		upTo(story, 'approach');
		wait(story, SWEEP.clear + 0.3);
		expect(story.snapshot().sight).toBe('turning');
		story.command('move');
		expect(story.where().station).toBe(2);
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
		expect(story.where().station).toBe(2);
	});

	it('cannot catch a ghost', () => {
		const story = new Story();
		upTo(story, 'approach');
		wait(story, SWEEP.clear + SWEEP.turning + 0.3);
		story.command('move', true);
		expect(story.where().station).toBe(2);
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
		const bus = new EventBus<WorldEvents & WatcherEvents & StoryEvents & OpeningEvents>();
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

	it('tells the world what the opening does, on the bus', () => {
		const { story, bus, goto } = setup();
		const heard: string[] = [];
		bus.on('opening.said', ({ lines }) => heard.push(...lines));
		const stood = vi.fn();
		bus.on('opening.stood', stood);
		const regarded = vi.fn();
		bus.on('opening.regarded', regarded);
		story.begin();
		story.command('cd stall');
		// what it said reached the log over the bus
		expect(heard.length).toBeGreaterThan(0);
		expect(stood).toHaveBeenLastCalledWith({ place: 'hub', station: 'stall' });
		story.command('look signs');
		expect(regarded).toHaveBeenLastCalledWith({ place: 'hub', thing: 'signs' });
		story.command('cd arcade');
		story.command('cd arcade');
		expect(goto).toHaveBeenLastCalledWith({ from: 'hub', to: 'arcade' });
		expect(stood).toHaveBeenLastCalledWith({ place: 'arcade', station: 'door' });
		// what is done in the arcade is told, for the world and the sound to follow
		const acted = vi.fn();
		bus.on('opening.acted', acted);
		story.command('cd booth');
		story.command('use jukebox');
		expect(acted).toHaveBeenLastCalledWith({
			gesture: 'work',
			deed: { verb: 'use', thing: 'jukebox', detail: 2 }
		});
		expect(story.snapshot().suggest).toBeUndefined();
		story.command('use booth');
		expect(story.snapshot().suggest).toBe('take strip');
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
		expect(type(story, 'open linkedin.url').error).toMatch(/not yet/);
	});
});
