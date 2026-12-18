import { StateMachine, type Part, type StateDef } from '#lib/core/state-machine';
import { MAX_STEP } from '#lib/core/time';
import { homePath, inOwnerHome, OWNER_HOME, resolvePath } from '#lib/content/fs';
import { designOf } from '#lib/kit/face';
import { denied, elevate, LEARNED, reauth, type Learnable } from '#lib/kit/shell';
import type { Sight } from '#lib/kit/stealth';
import { Explorer, type Deed, type Gesture, type Response } from '#lib/kit/explore';
import {
	ArcadeFloor,
	ticketLine,
	type LessonId,
	type Taught,
	type Tell,
	type Vote
} from '#lib/visit/arcade';
import {
	LEGS,
	quicknessOf,
	HUSKS,
	isChaser,
	LEG_SECONDS,
	Processes,
	type Husk,
	legOf,
	PACE,
	blockOf,
	runSeconds,
	secondsTo,
	STREET,
	STRUCK_SECONDS,
	TEACHES,
	WRECK_WAY,
	type Prize
} from '#lib/visit/street';
import {
	ChaseFight,
	SLIDERS,
	type ChaseFightKind,
	type ChaseFightSpec,
	type ChaseFightState
} from './chase-fight';
import { BEATS, HURRIED, TIPS, TUTORIAL } from './script';
import type { Beat, BeatId, Counter, Place, Speaker, TipId } from './script';
import { token } from '#lib/core/scope';

/** The least time between the Watcher's jeers. */
const JEER_GAP = 3;

/** Seconds a tip stays up. */
const TIP_SECONDS = 12;

export type Message = { who: Speaker; text: string };

/** Who points you down each way of the chase, by its word. */
export type Advice = Readonly<Record<string, readonly Speaker[]>>;

export type StorySnapshot = {
	/** The opening is playing; `undefined` beat means it has not begun or is over. */
	beat: BeatId | undefined;
	finished: boolean;
	place: Place;
	/** While exploring a place, where the prompt says you are: what `pwd` says there. */
	cwd: string | undefined;
	/** A line worth trying, where no one word goes on. */
	suggest: string | undefined;
	/** While exploring a place: every word it answers to (the terminal offers no others). */
	words: readonly string[] | undefined;
	/** What is being said, if anything. */
	message: Message | undefined;
	/** Changes with every new thing said. */
	serial: number;
	/** What to type to go on. */
	command: string | undefined;
	/** In the chase: the ways you may run (`cd <way>`), each a button on touch. */
	choices: readonly string[] | undefined;
	/** In the chase: who points down each way, first the one it is to be followed with. */
	advice: Advice;
	/** In the fall: the word to type before what is coming lands, and how long is left of how long. */
	quick: { word: string; left: number; seconds: number } | undefined;
	sight: Sight | undefined;
	/** In the arcade: tickets, lessons done of how many, and what you carry (for the visor). */
	arcade:
		| {
				tickets: number;
				learned: number;
				of: number;
				carried: readonly string[];
				/** QUORUM waiting for a vote. */
				vote?: Vote;
		  }
		| undefined;
};

/** What a line typed during the opening did: dealt with, or left to the shell. */
export type Reply = { handled: boolean };

/** `struck`: the city caught you dawdling in the chase (signal lost, never below a floor). */
export type StoryEvent = 'caught' | 'moved' | 'struck' | 'finished';

/** Where you stand: a spot of a place you explore, a stand of the street, a station of the causeway. */
export type Station = string | number;

/**
 * What the opening tells the world, as it happens (`app/publish.ts` puts each on the bus).
 * It never says where things are by being read: everything that changes is told.
 */
export type StoryFact =
	/** Something to show in the log (`show`: open the log for it). */
	| { type: 'said'; lines: string[]; error?: string; show: boolean }
	/** Where you stand now (none: the place's own view). */
	| { type: 'stood'; place: Place; station: Station | undefined }
	/** What your head rests on now (none: what the stand is for). */
	| { type: 'regarded'; place: Place; thing: string | undefined }
	/** Something done: seen done by the head, and followed by whoever wants (`deed`). */
	| { type: 'acted'; gesture?: Gesture | 'jolt' | 'dodge'; deed?: Deed }
	/** On to another place. */
	| { type: 'travelled'; from: Place; to: Place }
	/** A line the opening leaves to the shell. */
	| { type: 'passed' }
	/** In the arcade: something too knowing seen, something hidden noticed. */
	| { type: 'glimpsed'; tell: Tell }
	| { type: 'noticed'; hidden: string }
	| { type: 'advanced'; what: StoryEvent }
	/** In the chase: the ways you may run now, to be aimed at (none: none now). */
	| {
			type: 'offered';
			ways: readonly string[] | undefined;
			/** The colours of those pointing down each way (the first's is its own). */
			tones: Readonly<Record<string, readonly string[]>>;
	  }
	/** How fast the world runs against the clock on the wall (1: as it does). */
	| { type: 'paced'; rate: number }
	/** A quick-time event opens: what is coming (`wave`, `drones`, `beam`: drawn by the world), and for how long. */
	| { type: 'threatened'; attack: string; seconds: number }
	/** The turned, as processes: those there are now (none: there are none). */
	| { type: 'husks'; list: readonly Husk[] };

/** Where the opening has you, for whoever comes in late (the world, built after it began). */
export type Where = {
	place: Place;
	station: Station | undefined;
	regard: string | undefined;
	/** The beat being played (none: not running, or over). */
	beat: BeatId | undefined;
	/** The turned, as processes, if there are any now. */
	husks: readonly Husk[];
};

/** Where the opening has got to: at one of its beats, or over. */
export type Step = BeatId | 'over';

/** What the opening understands. `tick` is the eye's too, passed on to its round. */
export type StoryInput =
	| { type: 'tick'; dt: number }
	/** A line typed at the shell. `unseen`: the visitor is in ghost mode. */
	| { type: 'input'; line: string; unseen: boolean; via?: 'tab' | 'history' }
	/** Straight to the hub. */
	| { type: 'skip' }
	/** On to the next beat. */
	| { type: 'next' };

/** The crew's one-time tips, once the opening is over. */
type TipInput = { type: 'tick'; dt: number } | { type: 'notify'; id: TipId } | { type: 'dismiss' };

/** Commands that are safe to use at any point of the opening. */
const HARMLESS = [
	'help',
	'close',
	'turn',
	'step',
	'ls',
	'status',
	'whoami',
	'pwd',
	'clear',
	'echo',
	'theme',
	'settings',
	'audio',
	'volume',
	'ghost',
	'resume',
	'cat',
	'tree',
	'find',
	'grep',
	'ps',
	'pstree',
	'top',
	'man',
	'history',
	'inventory',
	'inv',
	'use',
	'play',
	'map',
	'look',
	'lookat',
	'lookaway',
	'slots',
	'jobs',
	'top',
	'logs',
	'trace',
	'hint',
	'lsblk',
	'df',
	'ss',
	'journalctl',
	// the answers to a question the shell has asked (leaving for the plain résumé)
	'y',
	'yes',
	'n',
	'no'
];
/** Commands that would pull you out of the scene. */
const BLOCKED = [
	'cd',
	'intro',
	'verify',
	'kill',
	'open',
	'climb',
	'walk',
	'listen',
	'take',
	'blackout',
	'go',
	'fail',
	'repair',
	'cordon',
	'uncordon',
	'rebalance',
	'stop',
	'run',
	'hide',
	'enter',
	'mount',
	'umount',
	'systemctl',
	'curl',
	'chmod',
	'ssh',
	'replay',
	'skip',
	'exit',
	'leave'
];

/** The beats in which the city's people are processes: from the turn to the edge. */
const HUSKED: readonly string[] = ['turned', ...LEGS.map((l) => l.id), 'cliff'];
/** Seconds each of the pack put down buys; and the least left, once there are none behind you. */
const BOUGHT = 4;
/** Seconds (the world's) between one of the car's sliders going down and the next coming. */
const SLIDER_GAP = 1.4;
const REPRIEVE = 3;

/** The Watcher, on the first bare `kill` it lets through. */
export const BARE_KILL =
	'You killed one of mine without asking. I let you. Next time, ask properly: sudo. I am listening for it.';

/** What each kind of fight is seen to do as it comes (a deed of the opening, for the world). */
const COMES: Readonly<Record<ChaseFightKind, string>> = {
	pounce: 'pounce',
	strike: 'rush',
	swarm: 'swarm',
	block: 'block',
	slide: 'slide'
};

/** Seconds after the roof's drop begins that the one sliding in the car comes. */
const SLIDE_AFTER = 0.4;

/** How fast the world runs with one standing in your way: all but stopped. */
export const BLOCK_PACE = 0.04;

/** What is said as each kind of fight ends: killed, evaded, spared by the snow globe, or struck. */
const FIGHT_LINES: Readonly<
	Record<ChaseFightKind, Record<'killed' | 'evaded' | 'spared' | 'struck' | 'error', string>>
> = {
	pounce: {
		killed: 'it comes apart in the air.',
		evaded: 'it comes down where you were.',
		spared: 'you throw the snow globe. it twists in the air to look, and comes down short.',
		struck: 'it lands on you, all of it, and the world goes white.',
		error: 'it had you.'
	},
	strike: {
		killed: 'you hit it with everything. it is thrown back, tearing apart.',
		evaded: 'its hand closes on the air where you were.',
		spared: 'you throw the snow globe. its hand opens to catch it instead of you.',
		struck: 'its hand closes on you, and the world tilts and goes red.',
		error: 'it had hold of you.'
	},
	swarm: {
		killed: 'the glove sweeps them. they go out together, like a street of lamps.',
		evaded: 'they close on where you were, on each other.',
		spared: 'you throw the snow globe. they stop, all of them, to look into it.',
		struck: 'they are on you, all of them, and the signal tears.',
		error: 'they had you.'
	},
	block: {
		killed: 'it comes apart, and you run through what is left of it.',
		evaded: 'you are past it before it can close.',
		spared: 'you throw the snow globe. it stoops to look, and you go round it.',
		struck: 'you run into it. it holds on, and something in you tears loose getting free.',
		error: 'it would not let you by.'
	},
	slide: {
		killed: 'the last shot takes it. it comes apart, and the car keeps sliding.',
		evaded: 'you are up the aisle and gone before it can come back.',
		spared: 'you throw the snow globe. it stops sliding to look into it.',
		struck: 'it slides in on you, all of it, and the car shudders and goes red.',
		error: 'it had you in the car.'
	}
};

/** The legs of the chase that begin with a look back (not the first: the eyes stay ahead). */
const LOOKS_BACK: readonly string[] = ['chase2'];

const IDLE: StorySnapshot = {
	beat: undefined,
	finished: false,
	place: 'hub',
	cwd: undefined,
	suggest: undefined,
	words: undefined,
	message: undefined,
	serial: 0,
	command: undefined,
	choices: undefined,
	advice: {},
	quick: undefined,
	sight: undefined,
	arcade: undefined
};

/**
 * The opening: seen, saved, briefed in the safehouse, then led cover to cover to the hub;
 * afterwards, the crew's tips. A machine with a state for each beat, which is the child of
 * the opening's scene. On the approach it has a child of its own, the stretches of cover,
 * and within each the eye's round. It knows nothing about rendering. `subscribe` follows
 * the Svelte store contract.
 *
 * It never locks anything: `skip` ends it from anywhere, beats that wait can run out, and
 * nothing here can trace the visitor.
 */
export class Story {
	/** A state for each beat, only running forward, then `over`. */
	readonly steps: StateMachine<Step, StoryInput>;
	/** The street, wandered before anything notices: a child of the first beat. */
	readonly street = new Explorer({
		def: STREET,
		report: (r) => {
			// a bowl at the stall or a cup at the bar teaches its command for the rest of the visit
			const taught = r.deed && TEACHES[r.deed.verb as keyof typeof TEACHES];
			if (taught) this.learned.add(taught);
			this.heard('hub', this.street, r);
		}
	});
	/** The arcade, walked about inside it: a child of its beat. */
	readonly arcade: ArcadeFloor = new ArcadeFloor({
		report: (r) => this.heard('arcade', this.arcade, r),
		teach: (t) => this.taught(t)
	});
	/** What the crew says once it is over, one tip at a time. */
	private readonly tips: StateMachine<'quiet' | 'showing', TipInput>;
	private state: StorySnapshot = IDLE;
	private readonly subscribers = new Set<(snapshot: StorySnapshot) => void>();
	private readonly listeners = new Set<(fact: StoryFact) => void>();
	/** What the head rests on: plain data, told as it changes. */
	private regard: string | undefined;
	private elapsed = 0;
	/** The tutorial was skipped: the turn plays quickly, then the fall. */
	private hurried = false;
	/** In the chase: the last way run, and how long the run in hand has left. */
	private ran: string | undefined;
	private running: number | undefined;
	/** This leg's lash has struck. */
	private struck = false;
	/** Seconds left of the run before the lure it was strikes (as its drop begins), if it was one. */
	private lured: number | undefined;
	/** The fights of this leg of the chase. */
	private fights: ChaseFight[] = [];
	/** On a run with one to stand in the way: it appears once the run has this long left. */
	private blocking: number | undefined;
	/** On the wrecked car's way: the one that follows slides in once the run has this long left (its roof has given way). */
	private sliding: number | undefined;
	/** How many of the car's sliders are down, and how long until the next comes (none: not coming). */
	private slain = 0;
	private nextSlider: number | undefined;
	/** The snow globe has been thrown (it spares you one strike). */
	private thrown = false;
	/** A bare `kill` has been let through once (the Watcher noticed; after it, `sudo` only). */
	private bareKilled = false;
	/** Wrong tries at the briefing's drill being played. */
	private fumbled = 0;
	/** In the fall: the quick-time event open now, and those over. */
	private quickOpen: number | undefined;
	private readonly quickDone = new Set<number>();
	/** Whether the chase's legs run against a clock (not under reduced motion). */
	private isClocked = true;
	/** How fast the world runs now (`PACE`): slowed while you choose a way, and up the falling train. */
	private rate = 1;
	private catches = 0;
	private tipLeft = 0;
	/** How many of the beat's other voices have spoken (see `Beat.counter`). */
	private countered = 0;
	/** How many of the beat's announcements the conductor has made. */
	private announced = 0;
	/** Seconds since the Watcher last jeered, so a burst of hits gets one. */
	private sinceJeer = Infinity;
	/** The people the city has turned, from the turn until you are off its edge. */
	readonly husks = new Processes();
	/** The commands the street's stall and bar have taught (or a skip handed over). */
	private readonly learned = new Set<Learnable>();
	private readonly told = new Set<TipId>();

	constructor() {
		const states = {
			over: { to: [], enter: (from?: Step) => this.finished(from) }
		} as unknown as Record<Step, StateDef<Step, StoryInput>>;
		// what each beat holds inside it: a place to explore
		const inside: Partial<Record<BeatId, Part>> = {
			roam: this.street,
			arcade: this.arcade
		};
		BEATS.forEach((beat, i) => {
			const next = (BEATS[i + 1]?.id ?? 'over') as Step;
			// skipping the tutorial runs the turn quickly; skipping the turn goes to the rescue
			const ahead: Step[] = [
				next,
				...(TUTORIAL.includes(beat.id) ? (['stir'] as const) : []),
				...(beat.skips ? [beat.skips] : []),
				...(beat.turn ? (['through'] as const) : []),
				'over'
			];
			states[beat.id] = {
				to: [...new Set(ahead)],
				enter: () => this.arrive(beat),
				child: inside[beat.id],
				on: {
					tick: ({ dt }) => {
						this.elapsed += Math.min(MAX_STEP, dt);
						// on the world's clock, which may be slowed
						const step = Math.min(MAX_STEP, dt);
						if (this.husks.step(step * this.rate, step)) this.tell();
						if (beat.announces) this.announce(beat);
						const due = beat.counter?.[this.countered];
						if (due && this.elapsed >= due.at) this.counter(due);
						if (beat.ways) return this.chase(beat, next, Math.min(MAX_STEP, dt));
						if (beat.quick?.length) this.quickTick();
						const after =
							beat.after && beat.after * (this.hurried && beat.turn ? HURRIED : 1);
						// skipped out of the tutorial: the turn, quickly, then off the edge
						if (after && this.elapsed >= after)
							return this.hurried && beat.id === 'seen' ? 'through' : next;
					},
					next: () => next,
					skip: () => this.skipping(),
					input: ({ line }) => this.hear(beat, next, line)
				}
			};
		});
		this.steps = new StateMachine<Step, StoryInput>({
			id: 'story',
			initial: BEATS[0].id,
			states
		});

		this.tips = new StateMachine<'quiet' | 'showing', TipInput>({
			id: 'crew',
			initial: 'quiet',
			states: {
				quiet: { to: ['showing'], on: { notify: ({ id }) => this.mention(id) } },
				showing: {
					to: ['quiet', 'showing'],
					on: {
						notify: ({ id }) => this.mention(id),
						tick: ({ dt }) => {
							if ((this.tipLeft -= Math.min(MAX_STEP, dt)) <= 0) return this.hush();
						},
						dismiss: () => this.hush()
					}
				}
			}
		});

		this.tips.start();
	}

	snapshot = () => this.state;

	/** The opening is playing. */
	get active() {
		return this.steps.running && !this.steps.is('over');
	}

	/** Whether FOUR NINES' grant is in the glove: sudo works. */
	get sudoer() {
		return this.arcade.state.carried.includes('sudo');
	}

	/** Whether a command the street teaches has been learned. */
	knows = (name: Learnable) => this.learned.has(name);

	get started() {
		return this.active || this.state.finished;
	}

	subscribe = (run: (snapshot: StorySnapshot) => void) => {
		this.subscribers.add(run);
		run(this.state);
		return () => {
			this.subscribers.delete(run);
		};
	};

	/** Hear each time the opening moves on: caught, moved, finished. */
	on = (listener: (event: StoryEvent) => void) =>
		this.onFact((fact) => {
			if (fact.type === 'advanced') listener(fact.what);
		});

	/** Hear everything the opening tells the world (`StoryFact`). */
	onFact = (listener: (fact: StoryFact) => void) => {
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	};

	/** Where you are and what you look at, for whoever comes in late. */
	where = (): Where => ({
		place: this.state.place,
		station: this.station(),
		regard: this.regard,
		beat: this.active ? this.state.beat : undefined,
		husks: this.husks.list()
	});

	/** What a half-typed line is about, in the place being explored, for the head to turn to. */
	facing = (line: string) => this.aiming(line) ?? this.exploring()?.facing(line);

	/**
	 * `cd ` and the start of a way, while the chase offers its ways: the head turns to the one it
	 * can only be, the surer the more is typed.
	 */
	private aiming = (line: string): { what: string; strength: number } | undefined => {
		const ways = this.state.choices?.map((c) => c.slice(3));
		const typed = /^\s*cd\s+(\S+)\s*$/.exec(line)?.[1].toLowerCase();
		if (!ways || !typed || this.running !== undefined) return undefined;
		const fits = ways.filter((w) => w.startsWith(typed));
		if (fits.length !== 1) return undefined;
		return {
			what: `${STREET.id}:way:${fits[0]}`,
			// it can only be this way: well round to it at once, all the way as it is finished
			strength: 0.8 + 0.2 * Math.min(1, typed.length / fits[0].length)
		};
	};

	/** Begin, if it has not been. (Its scene starts it too, which comes to the same.) */
	begin = () => {
		if (this.started) return;
		this.hurried = false;
		this.thrown = false;
		this.bareKilled = false;
		this.ran = undefined;
		this.running = undefined;
		this.lured = undefined;
		this.steps.start();
	};

	/**
	 * Begin at any beat, or over, as if it had been played to (the admin map). What the beat
	 * takes for granted is set first: in the chase, the way you ran to it.
	 */
	jump = (to: Step, within: { spot?: string; lesson?: LessonId } = {}) => {
		this.reset();
		this.hurried = false;
		this.thrown = false;
		this.bareKilled = false;
		const run = LEGS.findIndex((leg) => leg.id === to);
		const last = to === 'cliff' ? LEGS.at(-1) : LEGS[run - 1];
		this.ran = last && Object.keys(last.ways)[0];
		this.steps.startAt(to);
		const { spot, lesson } = within;
		if (to === 'roam' && spot) this.street.put(spot as Parameters<typeof this.street.put>[0]);
		if (to === 'arcade')
			this.arcade.jump({ spot: spot as Parameters<ArcadeFloor['jump']>[0]['spot'], lesson });
		const here = this.exploring();
		if (!here) return;
		this.emit({ type: 'stood', place: this.state.place, station: here.spot });
		this.set({
			cwd: this.cwd(),
			suggest: here.suggest(),
			words: this.wordsHere(),
			arcade: this.pocket()
		});
	};

	/** Forget everything, for a fresh visit. */
	/** The visitor's alias, granted by the scan: the arcade prints it where it should not know it. */
	call = (alias: string) => this.arcade.call(alias);

	/** Under reduced motion, nothing in the opening runs against a clock (QUORUM's vote). */
	motion = (reduced: boolean) => {
		this.arcade.clocked = !reduced;
		this.isClocked = !reduced;
	};

	/** Tab after `cd ` in the chase: the ways you may run. Nothing: the shell completes it. */
	complete = (
		line: string,
		nearest: readonly number[] = []
	): { line: string; options: string[] } | undefined => {
		const pkill = /^sudo\s+(pkill|killall)\s+(\S*)$/.exec(line);
		if (pkill && this.husks.active && HUSKS.name.startsWith(pkill[2]))
			return { line: `sudo ${pkill[1]} ${HUSKS.name}`, options: [] };
		const kill = /^(?:sudo\s+)?kill\s+(\d*)$/.exec(line);
		if (kill && this.husks.active) {
			const there = this.husks.list().filter((h) => h.state !== 'dying');
			// the nearest first, as the world has them
			const pids = [...nearest, ...there.map((h) => h.pid)].filter((p) =>
				there.some((h) => h.pid === p)
			);
			const fit = pids.find((p) => String(p).startsWith(kill[1]));
			return fit === undefined ? undefined : { line: `sudo kill ${fit}`, options: [] };
		}
		const ways = this.state.choices?.map((c) => c.slice(3));
		if (!ways || !this.active || !line.startsWith('cd ') || this.running !== undefined) return;
		const word = line.slice(3);
		const fits = ways.filter((w) => w.startsWith(word));
		if (fits.length === 1) return { line: `cd ${fits[0]}`, options: [] };
		return { line, options: fits.map((w) => `cd ${w}`) };
	};

	reset = () => {
		this.told.clear();
		this.learned.clear();
		this.catches = 0;
		this.tipLeft = 0;
		this.steps.stop();
		this.haunt('over');
		if (this.tips.is('showing')) this.tips.go('quiet');
		this.regard = undefined;
		this.ran = undefined;
		this.running = undefined;
		this.lured = undefined;
		this.pace(1);
		this.set({ ...IDLE, serial: this.state.serial });
	};

	/** Straight to the hub. */
	skip = () => void this.steps.send({ type: 'skip' });

	/** Time passes: for the beat being played, or else for the crew's tips. */
	tick = (dt: number) => {
		this.sinceJeer += dt;
		if (!this.steps.send({ type: 'tick', dt })) this.tips.send({ type: 'tick', dt });
	};

	/** A line typed at the shell. `unseen`: the visitor is in ghost mode. */
	command = (line: string, unseen = false, via?: 'tab' | 'history'): Reply => {
		// what it did is told as facts; whether the shell runs it is whether it was passed on
		if (this.leaving(line)) return { handled: true };
		let passed = false;
		const off = this.onFact((fact) => (passed ||= fact.type === 'passed'));
		const taken = this.steps.send({ type: 'input', line, unseen, via });
		off();
		return { handled: taken && !passed };
	};

	/** Something happened that the crew may have a word about. */
	notify = (id: TipId) => void this.tips.send({ type: 'notify', id });

	dismissTip = () => {
		if (!this.active) this.tips.send({ type: 'dismiss' });
	};

	/** The conductor, when an announcement's moment comes: a call like any other voice's. */
	private announce = (beat: Beat) => {
		const due = beat.announces![this.announced];
		if (!due || this.elapsed < due.at) return;
		this.announced++;
		this.set({ message: { who: 'conductor', text: due.text }, serial: this.state.serial + 1 });
	};

	/**
	 * The Watcher laughs or remarks as it hits you: a new line on the channel from it, at most one
	 * every few seconds, whatever else is being said.
	 */
	taunt = (text: string) => {
		if (this.sinceJeer < JEER_GAP) return;
		this.sinceJeer = 0;
		this.set({ message: { who: 'watcher', text }, serial: this.state.serial + 1 });
	};

	/** One of the beat's other voices cuts in: a new line on the channel, and the way it points to. */
	private counter = ({ who, text, way }: Counter) => {
		this.countered++;
		this.set({
			message: { who, text },
			serial: this.state.serial + 1,
			advice: way ? this.advising(this.state.advice, way, who) : this.state.advice
		});
	};

	/** `advice` with `who` added to those pointing down `way`. */
	private advising = (advice: Advice, way: string, who: Speaker): Advice => ({
		...advice,
		[way]: [...new Set([...(advice[way] ?? []), who])]
	});

	private arrive = (beat: Beat) => {
		const { id } = beat;
		// whatever was coming for you lands where you were
		for (const fight of this.fights) fight.send({ type: 'left' });
		this.fights = (beat.fights ?? []).map((spec) => this.fight(spec, id));
		this.countered = 0;
		this.announced = 0;
		this.pace(1);
		this.elapsed = 0;
		this.running = undefined;
		this.lured = undefined;
		this.blocking = undefined;
		this.sliding = undefined;
		this.slain = 0;
		this.nextSlider = undefined;
		this.struck = false;
		this.quickOpen = undefined;
		this.quickDone.clear();
		this.fumbled = 0;
		this.haunt(id);
		const from = this.state.place;
		this.set({
			beat: id,
			finished: false,
			place: beat.place,
			suggest: id === 'roam' ? 'ls' : undefined,
			command: beat.command,
			choices: undefined,
			advice: beat.way ? { [beat.way]: [beat.who] } : {},
			message: { who: beat.who, text: beat.text },
			serial: this.state.serial + 1,
			sight: beat.sight,
			arcade: undefined
		});
		this.set({ cwd: this.cwd(), words: this.wordsHere() });
		this.regard = beat.look;
		// the arcade is a building of the city: you walk in and out; only other worlds are jumped to
		const world = (place: Place) => (place === 'arcade' ? 'hub' : place);
		if (world(from) !== world(beat.place))
			this.emit({ type: 'travelled', from, to: beat.place });
		this.emit({ type: 'stood', place: beat.place, station: this.station() });
		this.emit({ type: 'regarded', place: beat.place, thing: beat.look });
		if (beat.aside) this.emit({ type: 'said', lines: [...beat.aside], show: true });
		if (beat.gesture) this.emit({ type: 'acted', gesture: beat.gesture });
		// a leg of the chase offers its ways now, unless it waits for something first (the wreck)
		if (beat.ways && !legOf(id)?.waits && !beat.fights?.length) this.offer(beat);
		this.set({ arcade: this.pocket() });
	};

	/**
	 * `cd` into the owner's home during the opening: refused, as Linux refuses it, until the
	 * opening is over (owner, 2026-12-05). `skip tutorial` and the plain résumé are the ways
	 * there any time; nothing else of the shell's is stopped here.
	 */
	private leaving = (line: string): boolean => {
		const [name, where, ...more] = line.trim().split(/\s+/);
		if (name !== 'cd' || !where || more.length || !this.active) return false;
		const path = resolvePath(homePath(), where);
		if (!inOwnerHome(path)) return false;
		this.emit({
			type: 'said',
			lines: [
				`(${OWNER_HOME} opens once you are through; 'skip tutorial' goes straight there)`
			],
			error: `bash: cd: ${where}: Permission denied`,
			show: true
		});
		return true;
	};

	/** The beat being played, if any. */
	private beat = () => BEATS.find((b) => b.id === this.state.beat);

	/** The place being explored now, if a beat holds one. */
	private exploring = () =>
		this.state.beat === 'roam'
			? this.street
			: this.state.beat === 'arcade'
				? this.arcade
				: undefined;

	/** The words the place being explored answers to (none while it is not one). */
	private wordsHere = () => {
		const room = this.state.beat === 'arcade' ? this.arcade.room : this.exploring();
		return room instanceof Explorer ? room.words() : undefined;
	};

	private cwd = () => {
		const room = this.state.beat === 'arcade' ? this.arcade.room : this.exploring();
		return room instanceof Explorer ? `${room.def.root}/${room.spot}` : undefined;
	};

	/** Where you stand: the spot of a place explored, the stretch of cover, or the beat's own. */
	private station = (): Station | undefined => {
		const beat = this.beat();
		if (!beat || !this.active) return undefined;
		const place = this.exploring();
		if (place) return place.spot;
		// in the chase, where the last way you ran came out
		if ((beat.ways || beat.id === 'cliff') && this.ran) return `run:${this.ran}`;
		return beat.station;
	};

	/** What a line taken by the place being explored did, told to the world. */
	private heard = <S extends string, R>(
		place: Place,
		explorer: { suggest(): string | undefined },
		r: Response<S, R>
	) => {
		this.emit({ type: 'said', lines: r.lines, error: r.error, show: true });
		if (r.walk) this.emit({ type: 'stood', place, station: r.walk });
		// a thing looked at stays in the eyes until you walk on
		if (r.regard !== undefined || r.walk) {
			this.regard = r.regard;
			this.emit({ type: 'regarded', place, thing: r.regard });
		}
		if (r.gesture || r.deed) this.emit({ type: 'acted', gesture: r.gesture, deed: r.deed });
		this.set({
			cwd: this.cwd(),
			suggest: explorer.suggest(),
			words: this.wordsHere(),
			arcade: this.pocket()
		});
		// out of the place (into the arcade, or back to the street), once this line is answered
		if (r.way) this.steps.send({ type: 'next' });
	};

	/** What the arcade's floor taught: the attendant speaks, a ticket prints, a lesson's lines. */
	private taught = (t: Taught) => {
		if (t.type === 'said')
			this.emit({ type: 'said', lines: t.lines, error: t.error, show: true });
		if (t.type === 'glimpsed') this.emit({ type: 'glimpsed', tell: t.tell });
		if (t.type === 'noticed') this.emit({ type: 'noticed', hidden: t.hidden });
		if (t.type === 'cleared')
			this.emit({
				type: 'said',
				lines: [
					'a ticket chatters out of the nearest machine.',
					ticketLine(t.tickets, t.fact)
				],
				show: true
			});
		if (t.type === 'speak' || t.type === 'cleared')
			this.set({
				message: { who: 'attendant', text: t.say },
				serial: this.state.serial + 1
			});
		if (t.type === 'cleared')
			this.emit({
				type: 'acted',
				deed: { verb: 'clear', thing: t.lesson, detail: t.tickets }
			});
		// a hint given, or a step done, changes what is lit up at the prompt
		const inside = this.state.beat === 'arcade';
		this.set({ arcade: this.pocket(), ...(inside && { suggest: this.arcade.suggest() }) });
	};

	/** What the visor shows in the arcade. */
	private pocket = (): StorySnapshot['arcade'] =>
		this.state.beat === 'arcade'
			? {
					tickets: this.arcade.state.tickets,
					learned: this.arcade.learned.done,
					of: this.arcade.learned.of,
					carried: [
						...(this.arcade.state.tokens ? [`token ×${this.arcade.state.tokens}`] : []),
						...this.arcade.state.carried
							.filter((c) => c !== 'sudo')
							.map((c) => (c === 'glove' && this.sudoer ? 'glove [sudo]' : c))
					],
					vote: this.arcade.voting
				}
			: undefined;

	/** Something to show in the log. */
	private say = (lines: string[], error?: string) =>
		this.emit({ type: 'said', lines, error, show: false });

	/** What the street teaches, handed over to someone who skips past it: nothing is locked. */
	private handOver = () => {
		for (const name of LEARNED) this.learned.add(name);
	};

	/** Straight to the city's harbour. */
	private skipping = (): Step => {
		this.handOver();
		this.say(['skipping ahead. you are at the harbour.']);
		return 'over';
	};

	/**
	 * Bare `skip`: in the tutorial, it ends there and the turn plays quickly (about 3 s), then
	 * the rescue; during the turn, straight to the rescue; after that, straight to the harbour.
	 */
	private skipOne = (beat: Beat): Step => {
		if (beat.skips) return beat.skips;
		if (TUTORIAL.includes(beat.id)) {
			this.hurried = true;
			this.handOver();
			this.say(['you leave the tutorial there.']);
			return 'stir';
		}
		if (beat.turn) return 'through';
		return this.skipping();
	};

	/** What a line typed during a beat does, when the place inside it (if any) had no use for it. */
	private hear = (beat: Beat, next: Step, line: string): Step | void => {
		const [name = '', ...rest] = line.trim().toLowerCase().split(/\s+/);
		if (name === 'skip' && rest[0] === 'tutorial') return this.skipping();
		if (name === 'skip') return this.skipOne(beat);
		const asked = elevate(line.toLowerCase());
		// one coming for you: in its window the bare `kill` counts too, as in the fall; and all of
		// them coming, the bare `pkill`
		const live = this.fights.filter((f) => f.live).map((f) => f.spec.kind);
		const many = ['pkill', 'killall'].includes(asked.name);
		const sweeps = live.includes('swarm') || live.includes('block');
		if (!asked.root && ((asked.name === 'kill' && live.length) || (many && sweeps)))
			return this.killing(beat, asked.name, asked.args);
		if (beat.ways && name === 'strike') return this.striking(beat);
		if (this.husks.active && ['kill', 'killall', 'pkill'].includes(asked.name)) {
			if (asked.root) return this.killing(beat, asked.name, asked.args);
			// the first bare kill goes through; the Watcher notices, and after that it is sudo or nothing
			if (!this.bareKilled) {
				this.bareKilled = true;
				this.killing(beat, asked.name, asked.args);
				return this.counter({ who: 'watcher', at: 0, text: BARE_KILL });
			}
			const target = asked.args.filter((a) => !a.startsWith('-')).join(' ') || 'husk';
			const { error, hint } = denied(asked.name, target);
			// the refusal first, as a shell gives it, then the way to ask
			this.say([], error);
			return this.say([hint]);
		}
		if (beat.ways && name === 'cd') return this.run(beat, rest.join(' '));
		// in the fall, a quick-time event open: the word, or anything else (but what is harmless) is a miss
		if (beat.quick && this.quickOpen !== undefined && !HARMLESS.includes(asked.name)) {
			const typed = line.trim().toLowerCase().split(/\s+/).join(' ');
			const word = this.quicks()[this.quickOpen].word;
			// `sudo` is the word, but in four seconds the bare command counts too
			const right = typed === word || `sudo ${typed}` === word;
			return this.resolve(this.quickOpen, right ? 'dodge' : 'hit');
		}
		if (line.trim().toLowerCase().split(/\s+/).join(' ') === beat.command) {
			// real commands still run; the story's own words are all it needs
			if (HARMLESS.includes(name)) this.emit({ type: 'passed' });
			return next;
		}
		// `sudo` before a harmless word (`sudo ps aux`) is the shell's to run
		if (name === 'sudo' && HARMLESS.includes(asked.name)) return this.emit({ type: 'passed' });
		// bare `open` only shows the log; `open <file>` would leave the scene
		if (HARMLESS.includes(name) || (name === 'open' && !rest.length))
			return this.emit({ type: 'passed' });
		// a drill of the briefing: fumbled once, it asks again; twice, it lets you on
		if (beat.drill && ++this.fumbled >= 2) {
			this.say([`close enough. (it was '${beat.command}')`]);
			return next;
		}
		if (BLOCKED.includes(name))
			return this.say([], "not yet. ('skip tutorial' goes straight to the city)");
		this.say(
			[],
			beat.command
				? `waiting for '${beat.command}' ('skip tutorial' goes straight to the city)`
				: "hold on ... ('skip tutorial' goes straight to the city)"
		);
	};

	/**
	 * A leg of the chase, as time passes: a run in hand goes on until you are there, and then
	 * the next leg; dawdle past `LEG_SECONDS` (never under reduced motion) and the city catches
	 * you: they take hold of you, signal is lost, and you are thrown on down the first way.
	 */
	private chase = (beat: Beat, next: Step, dt: number): Step | void => {
		// one at a time: a fight waits its turn until the one before it is over (no overlaps)
		let engaged = false;
		for (const fight of this.fights) {
			if (!engaged) fight.send({ type: 'tick', dt: dt * this.rate, wall: dt });
			engaged ||= fight.machine.is('waiting', 'coming', 'open');
		}
		// the city does not close in while there is something to do about it
		if (this.running === undefined && engaged)
			this.elapsed = Math.max(0, this.elapsed - Math.min(MAX_STEP, dt));
		this.windowed();
		if (this.nextSlider !== undefined && (this.nextSlider -= dt * this.rate) <= 0)
			this.slide(beat);
		if (this.running !== undefined) {
			// the run is on the world's clock, which may be slowed; the car does not let you off
			// until all three that come up its aisle are down
			const held =
				this.nextSlider !== undefined ||
				this.fights.some((f) => f.live && f.spec.kind === 'slide');
			if (!held || this.running > 0.3) this.running -= dt * this.rate;
			// a lure lets you set off, and takes you as you go over (down off the fence, say)
			if (this.lured !== undefined && (this.lured -= dt * this.rate) <= 0) {
				this.lured = undefined;
				if (!this.struck) this.strike(true);
			}
			if (this.blocking !== undefined && this.running <= this.blocking) this.block(beat);
			if (this.sliding !== undefined && this.running <= this.sliding) this.slide(beat);
			return this.running <= 0 ? next : undefined;
		}
		const leg = legOf(beat.id)!;
		const waits = leg.waits ?? 0;
		if (this.elapsed < waits) return;
		// with none of them left behind you, there is nobody to catch you
		if (!this.struck && !this.husks.chasing())
			this.elapsed = Math.min(this.elapsed, waits + LEG_SECONDS - REPRIEVE);
		// what it waited for has happened: now its ways
		if (waits && !this.state.choices && !this.struck) this.offer(beat);
		// a leg with fights offers its ways once they are done with
		if (!waits && !this.state.choices && !this.struck && !engaged) this.offer(beat);
		if (!this.isClocked || this.elapsed < waits + LEG_SECONDS) return;
		// they catch you: signal lost; a moment later you are thrown on
		if (!this.struck) this.strike();
		if (this.elapsed >= waits + LEG_SECONDS + STRUCK_SECONDS) this.run(beat, beat.ways![0]);
	};

	/**
	 * The city lays hold of you: signal lost (unless the snow globe takes the eye's attention
	 * instead). `lured`: you went where the Watcher pointed, and it was waiting.
	 */
	private strike = (lured = false) => {
		this.struck = true;
		this.pace(1);
		const spared = this.holds('globe') && !this.thrown;
		this.thrown ||= spared;
		if (!spared) this.emit({ type: 'advanced', what: 'struck' });
		this.emit({
			type: 'acted',
			gesture: 'jolt',
			deed: { verb: 'strike', thing: spared ? 'globe' : 'grab' }
		});
		if (spared)
			this.say([
				'you throw the snow globe. they stop to look into it, at a little street in the rain,',
				'and the nearest hand closes a pace short.'
			]);
		else if (lured)
			this.say(
				[
					'you took its word. it was waiting there, and something long and wet flings you on.'
				],
				'it was a lure.'
			);
		else
			this.say(
				[
					'they are on you. something long and wet coils round your ribs, squeezes, and hurls you on.'
				],
				'they had you.'
			);
	};

	/**
	 * The fall, as time passes: each quick-time event opens at its moment (what is coming is
	 * said, and the word to type shown), and runs out if nothing is typed: a hit, or under
	 * reduced motion, where nothing runs against a clock, a dodge.
	 */
	private quickTick = () => {
		const i =
			this.quickOpen ??
			this.quicks().findIndex((q, j) => !this.quickDone.has(j) && this.elapsed >= q.at);
		if (i < 0) return;
		const quick = this.quicks()[i];
		if (this.quickOpen === undefined) {
			this.quickOpen = i;
			this.emit({ type: 'said', lines: [quick.coming], show: true });
			this.emit({ type: 'threatened', attack: quick.attack, seconds: quick.seconds });
			this.set({ command: quick.word });
		}
		const left = quick.at + quick.seconds - this.elapsed;
		if (left > 0)
			return this.set({ quick: { word: quick.word, left, seconds: quick.seconds } });
		this.resolve(i, this.isClocked ? 'hit' : 'dodge');
	};

	/** A quick-time event over: twisted clear, or hit (signal lost, unless the snow globe takes it). */
	private resolve = (i: number, how: 'dodge' | 'hit') => {
		this.quickDone.add(i);
		this.quickOpen = undefined;
		this.set({ quick: undefined, command: undefined });
		const spared = how === 'hit' && this.holds('globe') && !this.thrown;
		this.thrown ||= spared;
		const landed = how === 'hit' && !spared;
		this.emit({
			type: 'acted',
			gesture: landed ? 'jolt' : 'dodge',
			deed: { verb: landed ? 'hit' : 'dodge', thing: this.quicks()[i].attack, detail: i }
		});
		if (landed) {
			this.emit({ type: 'advanced', what: 'struck' });
			return this.say(['it hits you. the world goes white, then red.'], 'it hit you.');
		}
		this.say([
			spared
				? 'you throw the snow globe. the eye looks into it, and what was coming goes wide.'
				: 'you twist clear. it goes past close enough to feel.'
		]);
	};

	/** One of them is in your way: a fight of its own, begun where the run has got to. */
	private block = (beat: Beat) => {
		this.blocking = undefined;
		this.sliding = undefined;
		this.fights.push(
			this.fight({ kind: 'block', at: 0, coming: beat.block!, slow: BLOCK_PACE }, beat.id)
		);
	};

	/** The one that landed on the wrecked car's roof comes after you down its aisle: a fight of its own. */
	private slide = (beat: Beat) => {
		this.sliding = undefined;
		this.nextSlider = undefined;
		this.fights.push(
			this.fight(
				{
					kind: 'slide',
					at: 0,
					coming: this.slain
						? 'another is coming up the aisle, sliding in on you.'
						: 'the one that landed on the roof came through with it. it is sliding up the aisle at you, and back.'
				},
				beat.id
			)
		);
	};

	/** A fight of this leg, told to the world as it goes. */
	private fight = (spec: ChaseFightSpec, id: string): ChaseFight => {
		// later in the chase, quicker (as the pack is: `quicknessOf`)
		const leg = LEGS.findIndex((l) => l.id === id);
		const quickness = quicknessOf(leg < 0 ? 0 : leg / (LEGS.length - 1));
		const fight = new ChaseFight({
			spec,
			world: this,
			quickness
		});
		fight.machine.onChange(({ from, to }) => this.fought(fight, from, to));
		return fight;
	};

	/**
	 * The one to come for you: the first of those behind you (in view as the head comes round),
	 * any of them else; never one already coming for you (an ambush is several).
	 */
	/** Whether anything runs against a clock (not under reduced motion): the fights ask. */
	get clocked() {
		return this.isClocked;
	}

	pick = () => {
		const taken = new Set(this.fights.filter((f) => f.live).map((f) => f.fighter?.slot));
		const running = this.husks
			.list()
			.filter((h) => isChaser(h.slot) && h.state === 'running' && !taken.has(h.slot));
		const one = running.find((h) => h.slot === 0) ?? running[0];
		return one && { slot: one.slot, pid: one.pid };
	};

	/** A fight has moved on: what is seen, said and lost. */
	private fought = (fight: ChaseFight, from: ChaseFightState, to: ChaseFightState) => {
		const slot = fight.fighter?.slot;
		const { kind } = fight.spec;
		const lines = FIGHT_LINES[kind];
		if (to === 'coming') {
			this.emit({ type: 'said', lines: [fight.spec.coming], show: true });
			// a block's deed names the way it stands in
			const thing = kind === 'block' ? this.ran! : HUSKS.name;
			this.emit({ type: 'acted', deed: { verb: COMES[kind], thing, detail: slot } });
			// all of them: a look back at what is coming
			if (kind === 'swarm')
				this.emit({ type: 'acted', deed: { verb: 'glance', thing: 'pack' } });
			// it is on you: the one thing to do is put it down (the ways come back when it is over)
			this.set({
				command: fight.word,
				choices: kind === 'block' || kind === 'slide' ? this.state.choices : undefined
			});
			return this.paceFights();
		}
		if (to === 'open') return;
		const was = from === 'coming' || from === 'open';
		if (was) {
			this.emit({ type: 'acted', deed: { verb: 'over', thing: kind, detail: slot } });
			const other = this.fights.find((f) => f !== fight && f.live);
			this.set({ quick: undefined, command: other?.word });
			this.paceFights();
		}
		if (to === 'struck') {
			const spared = this.holds('globe') && !this.thrown;
			this.thrown ||= spared;
			this.emit({
				type: 'acted',
				gesture: spared ? 'dodge' : 'jolt',
				deed: { verb: spared ? 'dodge' : 'hit', thing: kind, detail: slot }
			});
			if (spared) return this.say([lines.spared]);
			this.emit({ type: 'advanced', what: 'struck' });
			return this.say([lines.struck], lines.error);
		}
		if (to === 'evaded' && was) {
			this.emit({ type: 'acted', deed: { verb: 'dodge', thing: kind, detail: slot } });
			this.say([lines.evaded]);
		}
		if (to === 'killed') this.say([lines.killed]);
		// the car sends three, one after another
		if (to === 'killed' && kind === 'slide' && ++this.slain < SLIDERS)
			this.nextSlider = SLIDER_GAP;
	};

	/**
	 * How fast the world runs with fights on: as the one on wants (full speed; slowed, in an
	 * ambush; all but stopped, blocked); with none on, the run's pace again, or if ways are still
	 * offered, the slow of choosing.
	 */
	private paceFights = () => {
		const live = this.fights.filter((f) => f.live);
		if (live.length) return this.pace(Math.min(...live.map((f) => f.spec.slow ?? 1)));
		if (this.running !== undefined) this.pace(this.ran === WRECK_WAY ? PACE.wreck : 1);
		else if (this.state.choices) this.pace(PACE.choosing);
	};

	/** `strike`: the right hand, at one in your reach. */
	private striking = (beat: Beat) => {
		const fight = this.fights.find(
			(f) => ['strike', 'block'].includes(f.spec.kind) && f.window && f.fighter
		);
		if (!fight?.fighter) return this.say([], 'strike: nothing in reach.');
		const { slot, pid } = fight.fighter;
		this.husks.kill(pid);
		this.emit({ type: 'acted', deed: { verb: 'punch', thing: HUSKS.name, detail: slot } });
		fight.send({ type: 'smote', slot });
		if (beat.ways && !this.struck)
			this.elapsed = Math.max(legOf(beat.id)!.waits ?? 0, this.elapsed - BOUGHT);
		this.tell();
	};

	/** The window of whatever is coming for you, for the screen: the word, and the time left to type it. */
	private windowed = () => {
		const open = this.fights.find((f) => f.window);
		const window = open?.window;
		if (open?.word && window)
			this.set({ quick: { word: open.word, left: window.left, seconds: window.seconds } });
	};

	/** The quick-time events of the beat being played (the fall's, a leg of the run's). */
	private quicks = () => this.beat()?.quick ?? [];

	/** Whether you carry a prize from FOUR NINES (a token: any left in your pocket). */
	private holds = (prize: Prize) =>
		prize === 'token'
			? this.arcade.state.tokens > 0
			: this.arcade.state.carried.includes(prize);

	/** The ways from this leg: its own, and any a prize you carry opens. */
	private offered = (beat: Beat): string[] => {
		const tools = Object.entries(legOf(beat.id)?.tools ?? {});
		return [
			...beat.ways!,
			...tools.filter(([, t]) => this.holds(t.needs)).map(([word]) => word)
		];
	};

	/** Offer a leg's ways (after what it waited for): what was seen, and what a prize would open. */
	private offer = (beat: Beat) => {
		const ways = this.offered(beat);
		const tools = legOf(beat.id)?.tools ?? {};
		const noticed = ways.flatMap((w) => (tools[w] ? [tools[w].offer] : []));
		const lines = [...(beat.landed ?? []), ...noticed];
		if (lines.length) this.emit({ type: 'said', lines, show: true });
		this.set({ choices: ways.map((way) => `cd ${way}`) });
		this.pace(PACE.choosing);
		// the first choices: a look over your shoulder at what is coming
		if (this.isClocked && LOOKS_BACK.includes(beat.id))
			this.emit({ type: 'acted', deed: { verb: 'glance', thing: 'pack' } });
	};

	/** The world runs at `rate` now (never slowed under reduced motion). */
	private pace = (rate: number) => {
		const now = this.isClocked ? rate : 1;
		if (now === this.rate) return;
		this.rate = now;
		this.emit({ type: 'paced', rate: now });
	};

	/**
	 * `sudo kill <pid>` (or `kill husk`, the first behind you) and `sudo pkill husk` (or
	 * `killall`), while the city's people are processes: the glove's beam takes it, and each of the
	 * pack put down buys time before they can catch you. The line is the story's: the shell never
	 * sees it.
	 */
	private killing = (beat: Beat, name: string, args: string[]) => {
		const target = args.filter((a) => !a.startsWith('-')).join(' ');
		const many = name !== 'kill';
		if (!target)
			return this.say([
				`usage: sudo ${name} ${many ? HUSKS.name : '<pid>'}   (see sudo ps aux)`
			]);
		let slots: number[];
		/** The PID killed, for one. */
		let killed: number | undefined;
		if (many) {
			if (target !== HUSKS.name) return this.say([], `${name}: ${target}: no process found`);
			const all = this.husks.killAll();
			if (!all) {
				this.say([], reauth(this.husks.cooling));
				return this.say(['sudo kill <pid> still works, one at a time.']);
			}
			slots = all;
		} else {
			const pid =
				target === HUSKS.name
					? this.husks.list().find((h) => h.state === 'running')?.pid
					: +target;
			// one sliding in the car is shot only in reach (one shot puts it down)
			const sliding = this.fights.find(
				(f) => f.spec.kind === 'slide' && f.live && f.fighter?.pid === pid
			);
			const shot = sliding?.shoot();
			if (shot === 'miss')
				return this.say([
					'the shot goes wide: it is out of reach. wait for it to slide in.'
				]);
			const slot = pid === undefined ? undefined : this.husks.kill(pid);
			if (slot === undefined)
				return this.say([], `kill: ${target}: no such process (see sudo ps aux)`);
			slots = [slot];
			killed = pid;
		}
		for (const slot of slots)
			this.emit({ type: 'acted', deed: { verb: 'zap', thing: HUSKS.name, detail: slot } });
		this.say([
			many
				? `${name}: ${slots.length} husks terminated.`
				: `${HUSKS.name} (${killed}) terminated.`
		]);
		// the one coming for you, if it was among them, is over
		for (const slot of slots)
			for (const fight of this.fights) fight.send({ type: 'killed', slot, many });
		const bought = slots.filter(isChaser).length * BOUGHT;
		if (beat.ways && bought && !this.struck)
			this.elapsed = Math.max(legOf(beat.id)!.waits ?? 0, this.elapsed - bought);
		this.tell();
	};

	/** The processes as they are, told to whoever draws or lists them. */
	private tell = () => this.emit({ type: 'husks', list: this.husks.list() });

	/** They are there from the turn until you are off the edge. */
	private haunt = (id: string) => {
		const there = HUSKED.includes(id);
		if (there === this.husks.active) return;
		if (there) {
			// the grant is never locked away: VESPER hands it over if you never went to the counter
			const granted = this.sudoer;
			if (!granted) this.arcade.grant();
			this.husks.start();
			this.emit({
				type: 'said',
				lines: [
					...(granted
						? [
								"the power glove from FOUR NINES hums awake on your hand, and the grant's lens burns amber. root, for now. it is the only thing between you and them."
							]
						: [
								'[VESPER] you never turned your tickets in. approved anyway: catch. (a power glove, its lens burning amber: sudo.)'
							]),
					"[VESPER] those aren't people any more. they're processes, wearing what's left of them. sudo ps aux lists them. sudo kill <pid> puts one down; sudo pkill husk, the lot. don't let them touch you."
				],
				show: true
			});
		} else this.husks.stop();
		this.tell();
	};

	/** `cd <way>` in the chase: off down that way, if it is one from here. */
	private run = (beat: Beat, way: string) => {
		if (this.running !== undefined) return this.say(['you are already running.']);
		// one on you: it is that or nothing (running only gets you hit)
		const on = this.fights.find(
			(f) => f.live && f.spec.kind !== 'block' && f.spec.kind !== 'slide'
		);
		if (on?.word) return this.say([`it is on you. there is no running from it: ${on.word}`]);
		const ways = this.state.choices?.map((c) => c.slice(3));
		if (!ways) return this.say(['not yet.']);
		if (!ways.includes(way))
			return this.say(
				[`from here: ${ways.map((w) => `cd ${w}`).join(' · ')}`],
				way ? `no way to ${way} from here.` : 'cd where?'
			);
		// off before whatever was coming lands
		for (const fight of this.fights) fight.send({ type: 'left' });
		const tool = legOf(beat.id)?.tools?.[way];
		if (tool) this.emit({ type: 'said', lines: [tool.used], show: true });
		// the Watcher's way is a lure: it costs you (a leg that has struck already has cost you), as
		// you go down off what you went over, or at once on a way with no drop
		const lure = this.state.advice[way]?.includes('watcher') && !this.struck;
		const fling = lure ? (secondsTo(way, 'drop') ?? 0) : undefined;
		if (fling === 0) this.strike(true);
		this.lured = fling || undefined;
		// the voice you did not follow has a word to say
		const reply = beat.replies?.[way];
		if (reply) this.set({ message: reply, serial: this.state.serial + 1 });
		this.ran = way;
		this.running = runSeconds(way);
		const block = beat.block ? blockOf(way) : undefined;
		this.blocking = block && this.running - block.comes;
		// the car's roof gives way (its drop ends): the one that landed on it comes after you
		const gave = way === WRECK_WAY ? secondsTo(way, 'drop') : undefined;
		this.sliding = gave === undefined ? undefined : this.running - gave - SLIDE_AFTER;
		this.set({ choices: undefined, advice: {} });
		this.pace(way === WRECK_WAY ? PACE.wreck : 1);
		this.emit({ type: 'stood', place: 'hub', station: `run:${way}` });
		this.emit({ type: 'regarded', place: 'hub', thing: undefined });
	};

	/** The crew has something to say about `id`, if it has not said it. */
	private mention = (id: TipId): 'showing' | void => {
		if (!this.state.finished || this.told.has(id)) return;
		this.told.add(id);
		this.tipLeft = TIP_SECONDS;
		this.set({ message: TIPS[id], serial: this.state.serial + 1 });
		return 'showing';
	};

	private hush = (): 'quiet' => {
		this.tipLeft = 0;
		this.set({ message: undefined });
		return 'quiet';
	};

	private finished = (from: Step | undefined) => {
		this.haunt('over');
		const goodbye = from === 'arrived';
		this.pace(1);
		this.tipLeft = 0;
		if (this.tips.is('showing')) this.tips.go('quiet');
		this.set({
			beat: undefined,
			finished: true,
			place: 'hub',
			cwd: undefined,
			suggest: undefined,
			words: undefined,
			command: undefined,
			choices: undefined,
			advice: {},
			sight: undefined,
			message: undefined,
			serial: goodbye ? this.state.serial : this.state.serial + 1
		});
		this.regard = undefined;
		this.emit({ type: 'stood', place: 'hub', station: undefined });
		this.emit({ type: 'regarded', place: 'hub', thing: undefined });
		this.emit({ type: 'advanced', what: 'finished' });
	};

	private set = (patch: Partial<StorySnapshot>) => {
		const { choices: offered, advice } = this.state;
		this.state = { ...this.state, ...patch };
		this.subscribers.forEach((run) => run(this.state));
		// the ways on offer are aimed at out in the world, in the colour of whoever points down them
		if (this.state.choices !== offered || (this.state.choices && this.state.advice !== advice))
			this.emit({
				type: 'offered',
				ways: this.state.choices?.map((c) => c.slice(3)),
				tones: Object.fromEntries(
					Object.entries(this.state.advice).map(([way, who]) => [
						way,
						who.map((s) => designOf(s).accent)
					])
				)
			});
	};

	private emit = (fact: StoryFact) => this.listeners.forEach((listener) => listener(fact));
}

export const STORY = token<Story>('story');
