import { Machine, type Part, type StateDef } from '$lib/core/machine';
import { MAX_STEP } from '$lib/core/time';
import { MERCY, Sweep } from '$lib/kit/stealth';
import type { Sight } from '$lib/kit/stealth';
import { Explorer, type Deed, type Gesture, type Response } from '$lib/kit/explore';
import { ArcadeFloor, type Taught, type Tell, type Vote } from '$lib/visit/arcade';
import { STREET } from '$lib/visit/street';
import { BEATS, CAUGHT_LINES, COVER_LINES, LAST_COVER, TIPS } from './script';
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

export type StoryEvent = 'caught' | 'moved' | 'finished';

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
	| { type: 'acted'; gesture?: Gesture; deed?: Deed }
	/** On to another place. */
	| { type: 'travelled'; from: Place; to: Place }
	/** A line the opening leaves to the shell. */
	| { type: 'passed' }
	/** In the arcade: something too knowing seen, something hidden noticed. */
	| { type: 'glimpsed'; tell: Tell }
	| { type: 'noticed'; hidden: string }
	| { type: 'advanced'; what: StoryEvent };

/** Where the opening has you, for whoever comes in late (the world, built after it began). */
export type Where = { place: Place; station: Station | undefined; regard: string | undefined };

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
			states[beat.id] = {
				to: next === 'over' ? ['over'] : [next, 'over'],
				enter: () => this.arrive(beat),
				child: inside[beat.id],
				on: {
					tick: ({ dt }) => {
						this.elapsed += Math.min(MAX_STEP, dt);
						if (beat.after && this.elapsed >= beat.after) return next;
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
	where = (): Where => ({ place: this.state.place, station: this.station(), regard: this.regard });

	/** What a half-typed line is about, in the place being explored, for the head to turn to. */
	facing = (line: string) => this.exploring()?.facing(line);

	/** Begin, if it has not been. (Its scene starts it too, which comes to the same.) */
	begin = () => {
		if (!this.started) this.steps.start();
	};

	/** Forget everything, for a fresh visit. */
	/** The visitor's alias, granted by the scan: the arcade prints it where it should not know it. */
	call = (alias: string) => this.arcade.call(alias);

	/** Under reduced motion, nothing in the opening runs against a clock (QUORUM's vote). */
	motion = (reduced: boolean) => {
		this.arcade.clocked = !reduced;
	};

	reset = () => {
		this.told.clear();
		this.catches = 0;
		this.tipLeft = 0;
		this.steps.stop();
		if (this.tips.is('showing')) this.tips.go('quiet');
		this.regard = undefined;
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
		const from = this.state.place;
		this.set({
			beat: id,
			finished: false,
			place: beat.place,
			suggest: id === 'roam' ? 'ls' : undefined,
			command: beat.command,
			message: { who: beat.who, text: beat.text },
			serial: this.state.serial + 1,
			sight: beat.sight,
			arcade: undefined
		});
		this.regard = beat.look;
		if (from !== beat.place) this.emit({ type: 'travelled', from, to: beat.place });
		this.emit({ type: 'stood', place: beat.place, station: this.station() });
		this.emit({ type: 'regarded', place: beat.place, thing: beat.look });
		this.set({ arcade: this.pocket() });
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

	private skipping = (): Step => {
		this.say(['skipping ahead. you are at the hub.']);
		return 'over';
	};

	/** What a line typed during a beat does, when the place inside it (if any) had no use for it. */
	private hear = (beat: Beat, next: Step, line: string, unseen: boolean): Step | void => {
		const [name = '', ...rest] = line.trim().toLowerCase().split(/\s+/);
		if (name === 'skip') return this.skipping();
		if (name === beat.command && !rest.length) {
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
		if (BLOCKED.includes(name)) return this.say([], "not yet. ('skip' goes straight to the hub)");
		this.say(
			[],
			beat.command
				? `waiting for '${beat.command}' ('skip' ends the tutorial)`
				: "hold on ... ('skip' ends the tutorial)"
		);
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
