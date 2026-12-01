import { Machine, type StateDef } from '$lib/machine/machine';
import { BEATS, CAUGHT_LINES, COVER_LINES, LAST_COVER, TIPS } from './script';
import type { Beat, BeatId, Place, Speaker, TipId } from './script';

/** What the eye is doing on the approach. */
export type Sight = 'clear' | 'turning' | 'sweeping';

/** Seconds of each part of the eye's sweep on the approach. */
export const SWEEP = { clear: 4.5, turning: 1.4, sweeping: 2.8 } as const;
export const SWEEP_PERIOD = SWEEP.clear + SWEEP.turning + SWEEP.sweeping;

export const sightAt = (clock: number): Sight => {
	const at = clock % SWEEP_PERIOD;
	if (at < SWEEP.clear) return 'clear';
	return at < SWEEP.clear + SWEEP.turning ? 'turning' : 'sweeping';
};

/** Seconds into the turn that a move still counts as made while it was looking away. */
export const REACTION_GRACE = 0.6;

/** After this many catches the crew covers for you: nobody gets stuck on the water. */
export const MERCY = CAUGHT_LINES.length;
/** Seconds a tip stays up. */
const TIP_SECONDS = 12;

export type Message = { who: Speaker; text: string };

export type StorySnapshot = {
	/** The opening is playing; `undefined` beat means it has not begun or is over. */
	beat: BeatId | undefined;
	finished: boolean;
	place: Place;
	station: number | undefined;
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
};

export type StoryEvent = 'caught' | 'moved' | 'finished';

/** Where the opening has got to: not begun, at one of its beats, or over. */
export type Step = 'idle' | BeatId | 'finished';

/** Commands that are safe to use at any point of the opening. */
const HARMLESS = [
	'help',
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
	'inventory'
];
/** Commands that would pull you out of the scene. */
const BLOCKED = [
	'cd',
	'intro',
	'verify',
	'kill',
	'open',
	'hunt',
	'walk',
	'listen',
	'take',
	'blackout'
];

const IDLE: StorySnapshot = {
	beat: undefined,
	finished: false,
	place: 'hub',
	station: undefined,
	message: undefined,
	serial: 0,
	command: undefined,
	sight: undefined
};

/**
 * The opening: seen, saved, briefed in the safehouse, then led cover to cover to the hub;
 * afterwards, the crew's tips. Pure state advanced by `command` and `tick`; it knows
 * nothing about rendering. `subscribe` follows the Svelte store contract.
 *
 * It never locks anything: `skip` ends it from anywhere, beats that wait can run out, and
 * nothing here can trace the visitor.
 */
export class Story {
	/** One state per beat. They only run forward; `skip` and `reset` leave from anywhere. */
	readonly steps: Machine<Step>;
	private state: StorySnapshot = IDLE;
	private readonly subscribers = new Set<(snapshot: StorySnapshot) => void>();
	private readonly listeners = new Set<(event: StoryEvent) => void>();
	private elapsed = 0;
	private sweep = 0;
	private catches = 0;
	private tipLeft = 0;
	private readonly told = new Set<TipId>();

	constructor() {
		const states = {
			idle: { to: [BEATS[0].id] },
			finished: { to: ['idle'], enter: (from?: Step) => this.finished(from) }
		} as unknown as Record<Step, StateDef<Step, never>>;
		BEATS.forEach((beat, i) => {
			const next = BEATS[i + 1]?.id;
			states[beat.id] = {
				to: next ? [next, 'finished', 'idle'] : ['finished', 'idle'],
				enter: () => this.arrive(beat)
			};
		});
		this.steps = new Machine<Step>({ id: 'story', initial: 'idle', states });
		this.steps.start();
	}

	snapshot = () => this.state;

	/** Seconds into the eye's current sweep, for the meter. */
	get sweepClock() {
		return this.sweep % SWEEP_PERIOD;
	}

	/** The opening is playing. */
	get active() {
		return !this.steps.is('idle', 'finished');
	}

	get started() {
		return !this.steps.is('idle');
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

	begin = () => {
		if (!this.started) this.steps.go(BEATS[0].id);
	};

	/** Forget everything, for a fresh visit. */
	reset = () => {
		this.told.clear();
		this.catches = 0;
		this.tipLeft = 0;
		if (this.started) this.steps.go('idle');
		this.set({ ...IDLE, serial: this.state.serial });
	};

	/** Straight to the hub. */
	skip = () => {
		if (this.active) this.steps.go('finished');
	};

	tick = (dt: number) => {
		if (!this.active) {
			if (this.tipLeft > 0 && (this.tipLeft -= dt) <= 0) this.set({ message: undefined });
			return;
		}
		const beat = this.beat!;
		this.elapsed += dt;
		if (beat.id === 'approach') {
			this.sweep += dt;
			const sight = sightAt(this.sweep);
			if (sight !== this.state.sight) this.set({ sight });
		}
		if (beat.after && this.elapsed >= beat.after) this.advance();
	};

	/** A line typed at the shell. `unseen`: the visitor is in ghost mode. */
	command = (line: string, unseen = false): Reply => {
		if (!this.active) return { handled: false };
		const [name = '', ...rest] = line.trim().toLowerCase().split(/\s+/);
		const beat = this.beat!;
		if (name === 'skip') {
			this.skip();
			return { handled: true, lines: ['skipping ahead. you are at the hub.'] };
		}
		if (name === beat.command && !rest.length) {
			if (beat.id === 'approach') return this.move(unseen);
			this.advance();
			// real commands still run; the story's own words are all it needs
			return { handled: !HARMLESS.includes(name) };
		}
		if (beat.id === 'approach' && (name === 'wait' || name === 'hide')) {
			return { handled: true, lines: ['you keep your head down.'] };
		}
		if (HARMLESS.includes(name)) return { handled: false };
		if (BLOCKED.includes(name)) {
			return { handled: true, error: "not yet. ('skip' goes straight to the hub)" };
		}
		return {
			handled: true,
			error: beat.command
				? `waiting for '${beat.command}' ('skip' ends the tutorial)`
				: "hold on ... ('skip' ends the tutorial)"
		};
	};

	/** Something happened that the crew may have a word about. */
	notify = (id: TipId) => {
		if (!this.state.finished || this.told.has(id)) return;
		this.told.add(id);
		this.tipLeft = TIP_SECONDS;
		this.set({ message: TIPS[id], serial: this.state.serial + 1 });
	};

	dismissTip = () => {
		if (this.active) return;
		this.tipLeft = 0;
		this.set({ message: undefined });
	};

	private get beat(): Beat | undefined {
		return BEATS.find((b) => b.id === this.steps.state);
	}

	private arrive = (beat: Beat) => {
		const { id } = beat;
		this.elapsed = 0;
		this.sweep = 0;
		this.set({
			beat: id,
			finished: false,
			place: beat.place,
			station: beat.station,
			command: beat.command,
			message: { who: beat.who, text: beat.text },
			serial: this.state.serial + 1,
			sight: id === 'approach' ? 'clear' : id === 'seen' || id === 'rescue' ? 'sweeping' : undefined
		});
	};

	private advance = () => {
		const next = BEATS[BEATS.findIndex((b) => b.id === this.steps.state) + 1];
		this.steps.go(next ? next.id : 'finished');
	};

	private move = (unseen: boolean): Reply => {
		// grace only forgives being late: the meter reading clear is always safe
		const seenIt =
			sightAt(this.sweep) !== 'clear' &&
			sightAt(Math.max(0, this.sweep - REACTION_GRACE)) !== 'clear';
		if (seenIt && !unseen && this.catches < MERCY) {
			const text = CAUGHT_LINES[this.catches];
			this.catches++;
			// start the sweep over, so the next opening is a full one
			this.sweep = 0;
			this.set({
				message: { who: 'vesper', text },
				serial: this.state.serial + 1,
				sight: 'clear'
			});
			this.emit('caught');
			return { handled: true, error: 'it saw you move.' };
		}
		const station = this.state.station!;
		this.emit('moved');
		if (station >= LAST_COVER) {
			this.advance();
		} else {
			this.sweep = 0;
			this.set({
				station: station + 1,
				message: { who: 'vesper', text: COVER_LINES[station + 1] },
				serial: this.state.serial + 1,
				sight: 'clear'
			});
		}
		return { handled: true, lines: ['you slip forward.'] };
	};

	private finished = (from: Step | undefined) => {
		const goodbye = from === 'arrived';
		this.tipLeft = 0;
		this.set({
			beat: undefined,
			finished: true,
			place: 'hub',
			station: undefined,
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
