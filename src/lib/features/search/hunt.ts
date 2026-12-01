/**
 * The search for a district's door, cover to cover: move while the eye looks away, take
 * the way the clue names, pick the right building. A machine with a state for each fork,
 * whose child is the eye's round (leaving a fork starts the next round afresh). `subscribe`
 * follows the Svelte store contract.
 *
 * It never locks anything: a wrong way costs only the walk back, being seen is forgiven
 * after a few times, `leave` ends it, and `cd` always goes straight there.
 */
import { Machine, type StateDef } from '$lib/core/machine';
import { MERCY, Sweep, type Sight } from '$lib/features/stealth';
import { districtFor, LANDMARK_NAMES, type District, type Fork, type Side } from './districts';

export type HuntSnapshot = {
	/** The district being searched; none when not searching. */
	realm: string | undefined;
	/** Which fork you stand at, 0..2. */
	step: number;
	sight: Sight;
	/** The last thing that happened. */
	news: string;
	/** The signal has been listened for here. */
	heard: Side | undefined;
};

export type HuntEvent =
	{ type: 'caught' } | { type: 'found'; realm: string } | { type: 'left' | 'abandoned' };

export type HuntReply = { lines?: string[]; error?: string };

/** What the search understands. `tick` is the eye's, passed on to its round. */
export type HuntInput =
	| { type: 'tick'; dt: number }
	| { type: 'search'; realm: string }
	| { type: 'walk'; side: string; unseen: boolean }
	| { type: 'listen' }
	/** Give up and go back to the hub. */
	| { type: 'leave' }
	/** The shell is already taking you somewhere else. */
	| { type: 'depart' };

/** Not searching, or standing at one of a district's three forks. */
export type Stage = 'away' | 'fork1' | 'fork2' | 'fork3';
const FORKS = ['fork1', 'fork2', 'fork3'] as const;

const IDLE: HuntSnapshot = {
	realm: undefined,
	step: 0,
	sight: 'clear',
	news: '',
	heard: undefined
};

export class Hunt {
	/** Forks are passed one at a time; starting over or giving up works from any of them. */
	readonly stages: Machine<Stage, HuntInput>;
	private readonly sweep = new Sweep();
	private state: HuntSnapshot = IDLE;
	private catches = 0;
	private reply: HuntReply | undefined;
	/** Why the search is ending, told once it has. */
	private ending: HuntEvent | undefined;
	private readonly subscribers = new Set<(snapshot: HuntSnapshot) => void>();
	private readonly listeners = new Set<(event: HuntEvent) => void>();

	constructor() {
		const fork = (n: 0 | 1 | 2): StateDef<Stage, HuntInput> => ({
			to: n === 2 ? ['fork1', 'away'] : [FORKS[n + 1], 'fork1', 'away'],
			child: this.sweep,
			// stopped from outside while searching: the search is over
			exit: (to) => {
				if (to !== undefined) return;
				this.set(IDLE);
				this.emit({ type: 'abandoned' });
			},
			on: {
				search: ({ realm }) => this.begin(realm),
				listen: () => this.hear(),
				walk: ({ side, unseen }) => this.take(n, side, unseen),
				leave: () => this.finish({ type: 'left' }),
				depart: () => this.finish({ type: 'abandoned' })
			}
		});
		this.stages = new Machine<Stage, HuntInput>({
			id: 'search',
			initial: 'away',
			states: {
				away: {
					to: ['fork1'],
					enter: (from) => {
						if (!from) return;
						this.set(IDLE);
						if (this.ending) this.emit(this.ending);
						this.ending = undefined;
					},
					on: { search: ({ realm }) => this.begin(realm) }
				},
				fork1: fork(0),
				fork2: fork(1),
				fork3: fork(2)
			}
		});
		// the round of the eye shows on the meter
		this.sweep.sights.onChange(({ to }) => {
			if (this.active) this.set({ sight: to });
		});
		this.stages.start();
	}

	snapshot = () => this.state;

	get sweepClock() {
		return this.sweep.clock;
	}

	get active() {
		return !this.stages.is('away');
	}

	get district(): District | undefined {
		return this.state.realm ? districtFor(this.state.realm) : undefined;
	}

	get fork(): Fork | undefined {
		return this.district?.forks[this.state.step];
	}

	subscribe = (run: (snapshot: HuntSnapshot) => void) => {
		this.subscribers.add(run);
		run(this.state);
		return () => {
			this.subscribers.delete(run);
		};
	};

	on = (listener: (event: HuntEvent) => void) => {
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	};

	start = (realm: string) => {
		if (!districtFor(realm)) return false;
		this.stages.send({ type: 'search', realm });
		return this.state.realm === realm;
	};

	tick = (dt: number) => void this.stages.send({ type: 'tick', dt });

	/** Which way the signal comes from. Always safe: listening is not moving. */
	listen = (): HuntReply =>
		this.ask({ type: 'listen' }, 'listen: you are not searching for anything');

	/** `unseen`: the visitor is in ghost mode. */
	walk = (side: string, unseen = false): HuntReply =>
		this.ask(
			{ type: 'walk', side, unseen },
			'walk: you are not searching for anything (try: hunt experience)'
		);

	/** Give up and go back to the hub. */
	leave = () => void this.stages.send({ type: 'leave' });

	/** The shell is already taking you somewhere else. */
	abandon = () => void this.stages.send({ type: 'depart' });

	private ask = (event: HuntInput, nothing: string): HuntReply => {
		this.reply = undefined;
		this.stages.send(event);
		return this.reply ?? { error: nothing };
	};

	private begin = (realm: string): Stage | void => {
		const district = districtFor(realm);
		if (!district) return;
		this.catches = 0;
		this.set({ ...IDLE, realm, news: district.forks[0].clue });
		return 'fork1';
	};

	private hear = () => {
		const fork = this.fork!;
		this.set({ heard: fork.right });
		this.reply = {
			lines: [
				`the signal pulses from ${fork.right === 'ahead' ? 'dead ahead' : `the ${fork.right}`}.`
			]
		};
	};

	/** Try a way from fork `n`. */
	private take = (n: 0 | 1 | 2, side: string, unseen: boolean): Stage | void => {
		const fork = this.fork!;
		const way = fork.ways.find((w) => w.side === side);
		if (!way) {
			this.reply = { error: `walk: go ${fork.ways.map((w) => w.side).join(' or ')}` };
			return;
		}
		if (this.sweep.seen && !unseen && this.catches < MERCY) {
			this.catches++;
			this.sweep.reset();
			this.set({ sight: 'clear', news: 'It saw you move. Stay down, and go when it looks away.' });
			this.emit({ type: 'caught' });
			this.reply = { error: 'it saw you move.' };
			return;
		}
		// every try begins a fresh round of the eye
		this.sweep.reset();
		const name = LANDMARK_NAMES[way.landmark];
		if (way.side !== fork.right) {
			this.set({
				sight: 'clear',
				news: `Past ${name} there is only a flooded dead end. You double back. ${fork.clue}`
			});
			this.reply = { lines: [`dead end past ${name}. you double back.`] };
			return;
		}
		if (n === 2) {
			this.ending = { type: 'found', realm: this.state.realm! };
			this.reply = { lines: ['the wall opens. this is the door.'] };
			return 'away';
		}
		const step = n + 1;
		this.set({ step, sight: 'clear', heard: undefined, news: this.district!.forks[step].clue });
		this.reply = { lines: [`you slip past ${name}.`] };
		return FORKS[step];
	};

	private finish = (event: HuntEvent): Stage => {
		this.ending = event;
		return 'away';
	};

	private set = (patch: Partial<HuntSnapshot>) => {
		this.state = { ...this.state, ...patch };
		this.subscribers.forEach((run) => run(this.state));
	};

	private emit = (event: HuntEvent) => this.listeners.forEach((listener) => listener(event));
}

export const hunt = new Hunt();
