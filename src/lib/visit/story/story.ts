import { Machine, type Part, type StateDef } from '$lib/core/machine';
import { MAX_STEP } from '$lib/core/time';
import { DESTINATIONS, resolveLocation } from '$lib/content/locations';
import { MERCY, Sweep } from '$lib/kit/stealth';
import type { Sight } from '$lib/kit/stealth';
import { Explorer, type Deed, type Gesture, type Response } from '$lib/kit/explore';
import { ArcadeFloor, type Taught, type Tell, type Vote } from '$lib/visit/arcade';
import {
	LEG_SECONDS,
	QUICK,
	legOf,
	runSeconds,
	STREET,
	STRUCK_SECONDS,
	type Prize
} from '$lib/visit/street';
import { BEATS, CAUGHT_LINES, COVER_LINES, HURRIED, LAST_COVER, TIPS, TUTORIAL } from './script';
import type { Beat, BeatId, Place, Speaker, TipId } from './script';

/** Seconds a tip stays up. */
const TIP_SECONDS = 12;

export type Message = { who: Speaker; text: string };

export type StorySnapshot = {
	/** The opening is playing; `undefined` beat means it has not begun or is over. */
	beat: BeatId | undefined;
	finished: boolean;
	place: Place;
	/** A line worth trying, where no one word goes on. */
	suggest: string | undefined;
	/** What is being said, if anything. */
	message: Message | undefined;
	/** Changes with every new thing said. */
	serial: number;
	/** What to type to go on. */
	command: string | undefined;
	/** In the chase: the ways you may run (`cd <way>`), each a button on touch. */
	choices: readonly string[] | undefined;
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

/** Where you stand: a spot of a place you explore, a stretch of the approach's cover. */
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
	/** A question for the visitor (`[y/N]`): on yes, `then` is typed for them, line by line. */
	| { type: 'asked'; question: string; then: string[] }
	/** In the arcade: something too knowing seen, something hidden noticed. */
	| { type: 'glimpsed'; tell: Tell }
	| { type: 'noticed'; hidden: string }
	| { type: 'advanced'; what: StoryEvent };

/** Where the opening has you, for whoever comes in late (the world, built after it began). */
export type Where = {
	place: Place;
	station: Station | undefined;
	regard: string | undefined;
	/** The beat being played (none: not running, or over). */
	beat: BeatId | undefined;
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
	| { type: 'next' }
	/** A try at the next stretch of cover. */
	| { type: 'move'; unseen: boolean };

/** The crew's one-time tips, once the opening is over. */
type TipInput = { type: 'tick'; dt: number } | { type: 'notify'; id: TipId } | { type: 'dismiss' };

/** The cover crossed on the approach, one stretch at a time. */
type Stretch = `cover${number}`;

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
	'man',
	'history',
	'inventory',
	'inv',
	'use',
	'play',
	'map',
	'look',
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

const IDLE: StorySnapshot = {
	beat: undefined,
	finished: false,
	place: 'hub',
	suggest: undefined,
	message: undefined,
	serial: 0,
	command: undefined,
	choices: undefined,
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
	readonly steps: Machine<Step, StoryInput>;
	/** Crossing the cover of the approach. */
	private readonly cover: Machine<Stretch, StoryInput>;
	private readonly sweep = new Sweep();
	/** The street, wandered before anything notices: a child of the first beat. */
	readonly street = new Explorer(STREET, (r) => this.heard('hub', this.street, r));
	/** The arcade, walked about inside it: a child of its beat. */
	readonly arcade: ArcadeFloor = new ArcadeFloor(
		(r) => this.heard('arcade', this.arcade, r),
		(t) => this.taught(t)
	);
	/** What the crew says once it is over, one tip at a time. */
	private readonly tips: Machine<'quiet' | 'showing', TipInput>;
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
	/** The snow globe has been thrown (it spares you one strike). */
	private thrown = false;
	/** In the fall: the quick-time event open now, and those over. */
	private quickOpen: number | undefined;
	private readonly quickDone = new Set<number>();
	/** Whether the chase's legs run against a clock (not under reduced motion). */
	private clocked = true;
	private catches = 0;
	private tipLeft = 0;
	private readonly told = new Set<TipId>();

	constructor() {
		const stretches = {} as Record<Stretch, StateDef<Stretch, StoryInput>>;
		for (let n = 1; n <= LAST_COVER; n++) {
			stretches[`cover${n}`] = {
				to: n < LAST_COVER ? [`cover${n + 1}`] : [],
				child: this.sweep,
				// each stretch begins with a few words from VESPER, and a fresh round of the eye
				enter: (from) => {
					if (!from) return;
					this.set({
						message: { who: 'vesper', text: COVER_LINES[n] },
						serial: this.state.serial + 1,
						sight: 'clear'
					});
					this.emit({ type: 'stood', place: 'hub', station: n });
				},
				on: { move: ({ unseen }) => this.cross(n, unseen) }
			};
		}
		this.cover = new Machine<Stretch, StoryInput>({
			id: 'cover',
			initial: 'cover1',
			states: stretches
		});

		const states = {
			over: { to: [], enter: (from?: Step) => this.finished(from) }
		} as unknown as Record<Step, StateDef<Step, StoryInput>>;
		// what each beat holds inside it: a place to explore, or the approach's cover
		const inside: Partial<Record<BeatId, Part>> = {
			roam: this.street,
			arcade: this.arcade,
			approach: this.cover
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
						if (beat.ways) return this.chase(beat, next, Math.min(MAX_STEP, dt));
						if (beat.quick) this.quickTick();
						const after = beat.after && beat.after * (this.hurried && beat.turn ? HURRIED : 1);
						// skipped out of the tutorial: the turn, quickly, then off the edge
						if (after && this.elapsed >= after)
							return this.hurried && beat.id === 'seen' ? 'through' : next;
					},
					next: () => next,
					skip: () => this.skipping(),
					input: ({ line, unseen }) => this.hear(beat, next, line, unseen)
				}
			};
		});
		this.steps = new Machine<Step, StoryInput>({ id: 'story', initial: BEATS[0].id, states });

		this.tips = new Machine<'quiet' | 'showing', TipInput>({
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

		// the eye's round shows on the meter, while the approach is on
		this.sweep.sights.onChange(({ to }) => {
			if (this.steps.is('approach')) this.set({ sight: to });
		});
		this.tips.start();
	}

	snapshot = () => this.state;

	/** Seconds into the eye's current round, for the meter. */
	get sweepClock() {
		return this.sweep.clock;
	}

	/** The opening is playing. */
	get active() {
		return this.steps.running && !this.steps.is('over');
	}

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
		beat: this.active ? this.state.beat : undefined
	});

	/** What a half-typed line is about, in the place being explored, for the head to turn to. */
	facing = (line: string) => this.exploring()?.facing(line);

	/** Begin, if it has not been. (Its scene starts it too, which comes to the same.) */
	begin = () => {
		if (this.started) return;
		this.hurried = false;
		this.thrown = false;
		this.ran = undefined;
		this.running = undefined;
		this.steps.start();
	};

	/** Forget everything, for a fresh visit. */
	/** The visitor's alias, granted by the scan: the arcade prints it where it should not know it. */
	call = (alias: string) => this.arcade.call(alias);

	/** Under reduced motion, nothing in the opening runs against a clock (QUORUM's vote). */
	motion = (reduced: boolean) => {
		this.arcade.clocked = !reduced;
		this.clocked = !reduced;
	};

	/** Tab after `cd ` in the chase: the ways you may run. Nothing: the shell completes it. */
	complete = (line: string): { line: string; options: string[] } | undefined => {
		const ways = this.state.choices?.map((c) => c.slice(3));
		if (!ways || !this.active || !line.startsWith('cd ') || this.running !== undefined) return;
		const word = line.slice(3);
		const fits = ways.filter((w) => w.startsWith(word));
		if (fits.length === 1) return { line: `cd ${fits[0]}`, options: [] };
		return { line, options: fits.map((w) => `cd ${w}`) };
	};

	reset = () => {
		this.told.clear();
		this.catches = 0;
		this.tipLeft = 0;
		this.steps.stop();
		if (this.tips.is('showing')) this.tips.go('quiet');
		this.regard = undefined;
		this.ran = undefined;
		this.running = undefined;
		this.set({ ...IDLE, serial: this.state.serial });
	};

	/** Straight to the hub. */
	skip = () => void this.steps.send({ type: 'skip' });

	/** Time passes: for the beat being played, or else for the crew's tips. */
	tick = (dt: number) => {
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

	private arrive = (beat: Beat) => {
		const { id } = beat;
		this.elapsed = 0;
		this.running = undefined;
		this.struck = false;
		this.quickOpen = undefined;
		this.quickDone.clear();
		const from = this.state.place;
		this.set({
			beat: id,
			finished: false,
			place: beat.place,
			suggest: id === 'roam' ? 'ls' : undefined,
			command: beat.command,
			choices: undefined,
			message: { who: beat.who, text: beat.text },
			serial: this.state.serial + 1,
			sight: beat.sight,
			arcade: undefined
		});
		this.regard = beat.look;
		if (from !== beat.place) this.emit({ type: 'travelled', from, to: beat.place });
		this.emit({ type: 'stood', place: beat.place, station: this.station() });
		this.emit({ type: 'regarded', place: beat.place, thing: beat.look });
		if (beat.aside) this.emit({ type: 'said', lines: [...beat.aside], show: true });
		if (beat.gesture) this.emit({ type: 'acted', gesture: beat.gesture });
		// a leg of the chase offers its ways now, unless it waits for something first (the wreck)
		if (beat.ways && !legOf(id)?.waits) this.offer(beat);
		this.set({ arcade: this.pocket() });
	};

	/**
	 * `cd <section>` during the opening. While the tutorial runs it asks first (`[y/N]`), and
	 * yes ends it and goes in; once the turn has begun, it goes straight in. Nothing is locked.
	 */
	private leaving = (line: string): boolean => {
		const [name, where, ...more] = line.trim().split(/\s+/);
		if (name !== 'cd' || !where || more.length || !this.active) return false;
		const to = resolveLocation(where, '');
		if (!to || !DESTINATIONS.includes(to)) return false;
		const then = ['skip tutorial', `cd ${to.id}`];
		const beat = this.state.beat;
		// the turn has begun: the opening ends here, and the shell takes the line as it is
		if (!beat || !TUTORIAL.includes(beat)) {
			this.steps.go('over');
			return false;
		}
		const from = beat === 'arcade' ? 'the arcade' : 'the street';
		this.emit({ type: 'asked', question: `leave ${from} for ${to.id}?`, then });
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

	/** Where you stand: the spot of a place explored, the stretch of cover, or the beat's own. */
	private station = (): Station | undefined => {
		const beat = this.beat();
		if (!beat || !this.active) return undefined;
		const place = this.exploring();
		if (place) return place.spot;
		if (beat.id === 'approach' && this.cover.running) return Number(this.cover.state.slice(5));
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
		this.set({ suggest: explorer.suggest(), arcade: this.pocket() });
		// out of the place (into the arcade, or back to the street), once this line is answered
		if (r.way) this.steps.send({ type: 'next' });
	};

	/** What the arcade's floor taught: the attendant speaks, a ticket prints, a lesson's lines. */
	private taught = (t: Taught) => {
		if (t.type === 'said') this.emit({ type: 'said', lines: t.lines, error: t.error, show: true });
		if (t.type === 'glimpsed') this.emit({ type: 'glimpsed', tell: t.tell });
		if (t.type === 'noticed') this.emit({ type: 'noticed', hidden: t.hidden });
		if (t.type === 'cleared')
			this.emit({
				type: 'said',
				lines: [`a ticket chatters out of the nearest machine. IRIS · ADMIT ONE (${t.tickets})`],
				show: true
			});
		if (t.type === 'speak' || t.type === 'cleared')
			this.set({
				message: { who: 'attendant', text: t.say },
				serial: this.state.serial + 1
			});
		if (t.type === 'cleared')
			this.emit({ type: 'acted', deed: { verb: 'clear', thing: t.lesson, detail: t.tickets } });
		this.set({ arcade: this.pocket() });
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
					],
					vote: this.arcade.voting
				}
			: undefined;

	/** Something to show in the log. */
	private say = (lines: string[], error?: string) =>
		this.emit({ type: 'said', lines, error, show: false });

	/** Straight to the city's harbour. */
	private skipping = (): Step => {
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
			this.say(['you leave the tutorial there.']);
			return 'stir';
		}
		if (beat.turn) return 'through';
		return this.skipping();
	};

	/** What a line typed during a beat does, when the place inside it (if any) had no use for it. */
	private hear = (beat: Beat, next: Step, line: string, unseen: boolean): Step | void => {
		const [name = '', ...rest] = line.trim().toLowerCase().split(/\s+/);
		if (name === 'skip' && rest[0] === 'tutorial') return this.skipping();
		if (name === 'skip') return this.skipOne(beat);
		if (beat.ways && name === 'cd') return this.run(beat, rest.join(' '));
		// in the fall, a quick-time event open: the word, or anything else (but what is harmless) is a miss
		if (beat.quick && this.quickOpen !== undefined && !HARMLESS.includes(name)) {
			const right = line.trim().toLowerCase().split(/\s+/).join(' ') === QUICK[this.quickOpen].word;
			return this.resolve(this.quickOpen, right ? 'dodge' : 'hit');
		}
		if (line.trim().toLowerCase().split(/\s+/).join(' ') === beat.command) {
			// the approach has its own way of going on, the next stretch of cover
			if (beat.id === 'approach') return void this.cover.send({ type: 'move', unseen });
			// real commands still run; the story's own words are all it needs
			if (HARMLESS.includes(name)) this.emit({ type: 'passed' });
			return next;
		}
		if (beat.id === 'approach' && (name === 'wait' || name === 'hide'))
			return this.say(['you keep your head down.']);
		// bare `open` only shows the log; `open <file>` would leave the scene
		if (HARMLESS.includes(name) || (name === 'open' && !rest.length))
			return this.emit({ type: 'passed' });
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
	 * you: it lashes at you, signal is lost, and you are thrown on down the first way.
	 */
	private chase = (beat: Beat, next: Step, dt: number): Step | void => {
		if (this.running !== undefined) {
			this.running -= dt;
			return this.running <= 0 ? next : undefined;
		}
		const leg = legOf(beat.id)!;
		const waits = leg.waits ?? 0;
		if (this.elapsed < waits) return;
		// what it waited for has happened: now its ways
		if (waits && !this.state.choices && !this.struck) this.offer(beat);
		if (!this.clocked || this.elapsed < waits + LEG_SECONDS) return;
		// it catches you: a lash across your way, signal lost (unless the snow globe takes the
		// eye's attention instead); a moment later you are thrown on
		if (!this.struck) {
			this.struck = true;
			const spared = this.holds('globe') && !this.thrown;
			this.thrown ||= spared;
			if (!spared) this.emit({ type: 'advanced', what: 'struck' });
			this.emit({
				type: 'acted',
				gesture: 'jolt',
				deed: { verb: 'strike', thing: 'lash', detail: leg.from[1] }
			});
			if (spared)
				this.say([
					'you throw the snow globe. the eye looks into it, at a little street in the rain,',
					'and the lash comes down a pace short.'
				]);
			else
				this.say(
					['the street comes up at you, and something of it lashes across your way.'],
					'it caught you.'
				);
		}
		if (this.elapsed >= waits + LEG_SECONDS + STRUCK_SECONDS) this.run(beat, beat.ways![0]);
	};

	/**
	 * The fall, as time passes: each quick-time event opens at its moment (what is coming is
	 * said, and the word to type shown), and runs out if nothing is typed: a hit, or under
	 * reduced motion, where nothing runs against a clock, a dodge.
	 */
	private quickTick = () => {
		const i =
			this.quickOpen ?? QUICK.findIndex((q, j) => !this.quickDone.has(j) && this.elapsed >= q.at);
		if (i < 0) return;
		const quick = QUICK[i];
		if (this.quickOpen === undefined) {
			this.quickOpen = i;
			this.emit({ type: 'said', lines: [quick.coming], show: true });
			this.set({ command: quick.word });
		}
		const left = quick.at + quick.seconds - this.elapsed;
		if (left > 0) return this.set({ quick: { word: quick.word, left, seconds: quick.seconds } });
		this.resolve(i, this.clocked ? 'hit' : 'dodge');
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
			deed: { verb: landed ? 'hit' : 'dodge', thing: QUICK[i].attack, detail: i }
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

	/** Whether you carry a prize from IRIS (a token: any left in your pocket). */
	private holds = (prize: Prize) =>
		prize === 'token' ? this.arcade.state.tokens > 0 : this.arcade.state.carried.includes(prize);

	/** The ways from this leg: its own, and any a prize you carry opens. */
	private offered = (beat: Beat): string[] => {
		const tools = Object.entries(legOf(beat.id)?.tools ?? {});
		return [...beat.ways!, ...tools.filter(([, t]) => this.holds(t.needs)).map(([word]) => word)];
	};

	/** Offer a leg's ways (after what it waited for): what was seen, and what a prize would open. */
	private offer = (beat: Beat) => {
		const ways = this.offered(beat);
		const tools = legOf(beat.id)?.tools ?? {};
		const noticed = ways.flatMap((w) => (tools[w] ? [tools[w].offer] : []));
		const lines = [...(beat.landed ?? []), ...noticed];
		if (lines.length) this.emit({ type: 'said', lines, show: true });
		this.set({ choices: ways.map((way) => `cd ${way}`) });
	};

	/** `cd <way>` in the chase: off down that way, if it is one from here. */
	private run = (beat: Beat, way: string) => {
		if (this.running !== undefined) return this.say(['you are already running.']);
		const ways = this.state.choices?.map((c) => c.slice(3));
		if (!ways) return this.say(['not yet.']);
		if (!ways.includes(way))
			return this.say(
				[`from here: ${ways.map((w) => `cd ${w}`).join(' · ')}`],
				way ? `no way to ${way} from here.` : 'cd where?'
			);
		const tool = legOf(beat.id)?.tools?.[way];
		if (tool) this.emit({ type: 'said', lines: [tool.used], show: true });
		this.ran = way;
		this.running = runSeconds(way);
		this.set({ choices: undefined });
		this.emit({ type: 'stood', place: 'hub', station: `run:${way}` });
		this.emit({ type: 'regarded', place: 'hub', thing: undefined });
	};

	/** A try at leaving stretch `n` of the cover. */
	private cross = (n: number, unseen: boolean): Stretch | void => {
		if (this.sweep.seen && !unseen && this.catches < MERCY) {
			const text = CAUGHT_LINES[this.catches];
			this.catches++;
			// start the round over, so the next opening is a full one
			this.sweep.reset();
			this.set({
				message: { who: 'vesper', text },
				serial: this.state.serial + 1,
				sight: 'clear'
			});
			this.emit({ type: 'advanced', what: 'caught' });
			this.say([], 'it saw you move.');
			return;
		}
		this.emit({ type: 'advanced', what: 'moved' });
		this.say(['you slip forward.']);
		if (n < LAST_COVER) return `cover${n + 1}`;
		// out of cover: the opening goes on, once this move is done
		this.steps.send({ type: 'next' });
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
		const goodbye = from === 'arrived';
		this.tipLeft = 0;
		if (this.tips.is('showing')) this.tips.go('quiet');
		this.set({
			beat: undefined,
			finished: true,
			place: 'hub',
			suggest: undefined,
			command: undefined,
			choices: undefined,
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
		this.state = { ...this.state, ...patch };
		this.subscribers.forEach((run) => run(this.state));
	};

	private emit = (fact: StoryFact) => this.listeners.forEach((listener) => listener(fact));
}

export const story = new Story();
