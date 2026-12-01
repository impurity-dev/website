/**
 * The search for a district's door, cover to cover: move while the eye looks away, take
 * the way the clue names, pick the right building. Pure state advanced by `walk` and
 * `tick`. `subscribe` follows the Svelte store contract.
 *
 * It never locks anything: a wrong way costs only the walk back, being seen is forgiven
 * after a few times, `leave` ends it, and `cd` always goes straight there.
 */
import { Machine } from '$lib/core/machine';
import {
	MERCY,
	REACTION_GRACE,
	SWEEP_PERIOD,
	sightAt,
	type Sight
} from '$lib/features/opening/story';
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
	readonly stages = new Machine<Stage>({
		id: 'search',
		initial: 'away',
		states: {
			away: { to: ['fork1'] },
			fork1: { to: ['fork2', 'fork1', 'away'] },
			fork2: { to: ['fork3', 'fork1', 'away'] },
			fork3: { to: ['fork1', 'away'] }
		}
	});
	private state: HuntSnapshot = IDLE;
	private clock = 0;
	private catches = 0;
	private readonly subscribers = new Set<(snapshot: HuntSnapshot) => void>();
	private readonly listeners = new Set<(event: HuntEvent) => void>();

	constructor() {
		this.stages.start();
	}

	snapshot = () => this.state;

	get sweepClock() {
		return this.clock % SWEEP_PERIOD;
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
		const district = districtFor(realm);
		if (!district) return false;
		this.clock = 0;
		this.catches = 0;
		this.stages.go('fork1');
		this.set({ ...IDLE, realm, news: district.forks[0].clue });
		return true;
	};

	tick = (dt: number) => {
		if (!this.active) return;
		this.clock += dt;
		const sight = sightAt(this.clock);
		if (sight !== this.state.sight) this.set({ sight });
	};

	/** Which way the signal comes from. Always safe: listening is not moving. */
	listen = (): HuntReply => {
		const fork = this.fork;
		if (!fork) return { error: 'listen: you are not searching for anything' };
		this.set({ heard: fork.right });
		return {
			lines: [
				`the signal pulses from ${fork.right === 'ahead' ? 'dead ahead' : `the ${fork.right}`}.`
			]
		};
	};

	/** `unseen`: the visitor is in ghost mode. */
	walk = (side: string, unseen = false): HuntReply => {
		const fork = this.fork;
		if (!fork) return { error: 'walk: you are not searching for anything (try: hunt experience)' };
		const way = fork.ways.find((w) => w.side === side);
		if (!way) return { error: `walk: go ${fork.ways.map((w) => w.side).join(' or ')}` };
		const seen =
			sightAt(this.clock) !== 'clear' &&
			sightAt(Math.max(0, this.clock - REACTION_GRACE)) !== 'clear';
		if (seen && !unseen && this.catches < MERCY) {
			this.catches++;
			this.clock = 0;
			this.set({ sight: 'clear', news: 'It saw you move. Stay down, and go when it looks away.' });
			this.emit({ type: 'caught' });
			return { error: 'it saw you move.' };
		}
		this.clock = 0;
		const name = LANDMARK_NAMES[way.landmark];
		if (way.side !== fork.right) {
			const news = `Past ${name} there is only a flooded dead end. You double back. ${fork.clue}`;
			this.set({ sight: 'clear', news });
			return { lines: [`dead end past ${name}. you double back.`] };
		}
		const realm = this.state.realm!;
		if (this.stages.is('fork3')) {
			this.stages.go('away');
			this.set(IDLE);
			this.emit({ type: 'found', realm });
			return { lines: ['the wall opens. this is the door.'] };
		}
		const step = this.state.step + 1;
		this.stages.go(FORKS[step]);
		this.set({ step, sight: 'clear', heard: undefined, news: this.district!.forks[step].clue });
		return { lines: [`you slip past ${name}.`] };
	};

	/** Give up and go back to the hub. */
	leave = () => this.end('left');

	/** The shell is already taking you somewhere else. */
	abandon = () => this.end('abandoned');

	private end = (type: 'left' | 'abandoned') => {
		if (!this.active) return;
		this.stages.go('away');
		this.set(IDLE);
		this.emit({ type });
	};

	private set = (patch: Partial<HuntSnapshot>) => {
		this.state = { ...this.state, ...patch };
		this.subscribers.forEach((run) => run(this.state));
	};

	private emit = (event: HuntEvent) => this.listeners.forEach((listener) => listener(event));
}

export const hunt = new Hunt();
