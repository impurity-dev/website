import { Machine, type StateDef } from '$lib/core/machine';
import { MAX_STEP } from '$lib/core/time';
import { MERCY, Sweep } from '$lib/features/stealth';
import type { Sight } from '$lib/features/stealth';
import { createOutside, type LookId, type Spot } from './outside';
import { createFloor, type ArcadeSpot } from '$lib/features/arcade';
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
	station: number | Spot | undefined;
	/** Where you stand inside the arcade, while you are in it. */
	inside: ArcadeSpot | undefined;
	/** What the head is turned to, out on the water. */
	look: LookId | undefined;
	/** A line worth trying, where no one word goes on. */
	suggest: string | undefined;
	/** What is being said, if anything. */
	message: Message | undefined;
	/** Changes with every new thing said. */
	serial: number;
	/** What to type to go on. */
	command: string | undefined;
	sight: Sight | undefined;
};

/** What a line typed during the opening did. */
export type Reply = {
	/** The opening dealt with it; the shell should not run it. */
	handled: boolean;
	lines?: string[];
	error?: string;
	/** There is something to read: the log is opened for it. */
	show?: boolean;
};

export type StoryEvent = 'caught' | 'moved' | 'finished';

/** Where the opening has got to: at one of its beats, or over. */
export type Step = BeatId | 'over';

/** What the opening understands. `tick` is the eye's too, passed on to its round. */
export type StoryInput =
	| { type: 'tick'; dt: number }
	/** A line typed at the shell. `unseen`: the visitor is in ghost mode. */
	| { type: 'input'; line: string; unseen: boolean }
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
	'skip'
];

const IDLE: StorySnapshot = {
	beat: undefined,
	finished: false,
	place: 'hub',
	station: undefined,
	inside: undefined,
	look: undefined,
	suggest: undefined,
	message: undefined,
	serial: 0,
	command: undefined,
	sight: undefined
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
	/** The water outside, wandered before anything notices: a child of the first beat. */
	readonly outside = createOutside();
	/** The arcade's floor, walked about inside it: a child of its beat. */
	readonly floor = createFloor();
	/** What the crew says once it is over, one tip at a time. */
	private readonly tips: Machine<'quiet' | 'showing', TipInput>;
	private state: StorySnapshot = IDLE;
	private readonly subscribers = new Set<(snapshot: StorySnapshot) => void>();
	private readonly listeners = new Set<(event: StoryEvent) => void>();
	private elapsed = 0;
	private catches = 0;
	private tipLeft = 0;
	private reply: Reply | undefined;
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
						station: n,
						message: { who: 'vesper', text: COVER_LINES[n] },
						serial: this.state.serial + 1,
						sight: 'clear'
					});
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
		BEATS.forEach((beat, i) => {
			const next = (BEATS[i + 1]?.id ?? 'over') as Step;
			states[beat.id] = {
				to: next === 'over' ? ['over'] : [next, 'over'],
				enter: () => this.arrive(beat),
				child:
					beat.id === 'approach'
						? this.cover
						: beat.id === 'roam'
							? this.outside
							: beat.id === 'arcade'
								? this.floor
								: undefined,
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

	on = (listener: (event: StoryEvent) => void) => {
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	};

	/** Begin, if it has not been. (Its scene starts it too, which comes to the same.) */
	begin = () => {
		if (!this.started) this.steps.start();
	};

	/** Forget everything, for a fresh visit. */
	reset = () => {
		this.told.clear();
		this.catches = 0;
		this.tipLeft = 0;
		this.steps.stop();
		if (this.tips.is('showing')) this.tips.go('quiet');
		this.set({ ...IDLE, serial: this.state.serial });
	};

	/** Straight to the hub. */
	skip = () => void this.steps.send({ type: 'skip' });

	/** Time passes: for the beat being played, or else for the crew's tips. */
	tick = (dt: number) => {
		if (!this.steps.send({ type: 'tick', dt })) this.tips.send({ type: 'tick', dt });
	};

	/** A line typed at the shell. `unseen`: the visitor is in ghost mode. */
	command = (line: string, unseen = false): Reply => {
		this.reply = undefined;
		this.steps.send({ type: 'input', line, unseen });
		return this.reply ?? { handled: false };
	};

	/** Something happened that the crew may have a word about. */
	notify = (id: TipId) => void this.tips.send({ type: 'notify', id });

	dismissTip = () => {
		if (!this.active) this.tips.send({ type: 'dismiss' });
	};

	private arrive = (beat: Beat) => {
		const { id } = beat;
		this.elapsed = 0;
		this.set({
			beat: id,
			finished: false,
			place: beat.place,
			station: beat.stays ? this.state.station : beat.station,
			inside: id === 'arcade' ? 'door' : undefined,
			look: beat.look,
			suggest: id === 'roam' ? 'ls' : undefined,
			command: beat.command,
			message: { who: beat.who, text: beat.text },
			serial: this.state.serial + 1,
			sight: beat.sight
		});
	};

	private skipping = (): Step => {
		this.reply = { handled: true, lines: ['skipping ahead. you are at the hub.'] };
		return 'over';
	};

	/** What a line typed during a beat does. */
	private hear = (beat: Beat, next: Step, line: string, unseen: boolean): Step | void => {
		const [name = '', ...rest] = line.trim().toLowerCase().split(/\s+/);
		if (name === 'skip') return this.skipping();
		if (beat.id === 'roam') {
			const wandered = this.wander(line);
			if (wandered) return;
		}
		if (beat.id === 'arcade' && this.within(line)) return;
		if (name === beat.command && !rest.length) {
			// the approach has its own way of going on, the next stretch of cover
			if (beat.id === 'approach') return void this.cover.send({ type: 'move', unseen });
			// real commands still run; the story's own words are all it needs
			this.reply = { handled: !HARMLESS.includes(name) };
			return next;
		}
		if (beat.id === 'approach' && (name === 'wait' || name === 'hide')) {
			this.reply = { handled: true, lines: ['you keep your head down.'] };
			return;
		}
		// bare `open` only shows the log; `open <file>` would leave the scene
		if (HARMLESS.includes(name) || (name === 'open' && !rest.length)) {
			this.reply = { handled: false };
			return;
		}
		if (BLOCKED.includes(name)) {
			this.reply = { handled: true, error: "not yet. ('skip' goes straight to the hub)" };
			return;
		}
		this.reply = {
			handled: true,
			error: beat.command
				? `waiting for '${beat.command}' ('skip' ends the tutorial)`
				: "hold on ... ('skip' ends the tutorial)"
		};
	};

	/** A line typed out on the water. True if it was a word of the water. */
	private wander = (line: string) => {
		const heard = this.outside.hear(line);
		if (!heard.ours) return false;
		this.reply = { handled: true, lines: heard.lines, error: heard.error, show: true };
		const spot = this.outside.spot;
		const waded = spot !== this.state.station;
		this.set({
			station: spot,
			look: heard.look ?? (waded ? undefined : this.state.look),
			suggest: this.outside.suggest()
		});
		// through the arcade's doors, once this line has been answered
		if (heard.enter) this.steps.send({ type: 'next' });
		return true;
	};

	/** A line typed inside the arcade. True if it was a word of the arcade's. */
	private within = (line: string) => {
		const heard = this.floor.hear(line);
		if (!heard.ours) return false;
		this.reply = { handled: true, lines: heard.lines, error: heard.error, show: true };
		this.set({ inside: this.floor.spot });
		// back out through the doors: you stand at them on the street, and it begins to stir
		if (heard.left) {
			this.set({ station: 'door', inside: undefined });
			this.steps.send({ type: 'next' });
		}
		return true;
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
			this.emit('caught');
			this.reply = { handled: true, error: 'it saw you move.' };
			return;
		}
		this.emit('moved');
		this.reply = { handled: true, lines: ['you slip forward.'] };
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
			station: undefined,
			look: undefined,
			suggest: undefined,
			command: undefined,
			sight: undefined,
			message: undefined,
			serial: goodbye ? this.state.serial : this.state.serial + 1
		});
		this.emit('finished');
	};

	private set = (patch: Partial<StorySnapshot>) => {
		this.state = { ...this.state, ...patch };
		this.subscribers.forEach((run) => run(this.state));
	};

	private emit = (event: StoryEvent) => this.listeners.forEach((listener) => listener(event));
}

export const story = new Story();
