/**
 * The search for the building that holds a section, street to street through the city:
 * move while the eye looks away, follow the signal to the ward where the building stands.
 * A machine whose child is the eye's round (every try starts the round afresh). `subscribe`
 * follows the Svelte store contract.
 *
 * It never locks anything: a wrong way costs only the walk back, being seen is forgiven
 * after a few times, `leave` ends it, and `cd` always goes straight there.
 */
import { Machine, type StateDef } from '$lib/core/machine';
import { MERCY, Sweep, type Sight } from '$lib/features/stealth';
import {
	compass,
	findWard,
	neighbours,
	ward as wardOf,
	wayTo,
	type WardId
} from '$lib/features/topology';
import { districtFor, type District } from './districts';

export type HuntSnapshot = {
	/** The section being searched for; none when not searching. */
	realm: string | undefined;
	/** The ward you stand in. */
	at: WardId | undefined;
	/** How many streets have been walked. */
	step: number;
	sight: Sight;
	/** The last thing that happened. */
	news: string;
	/** The ward the signal was last heard to come from. */
	heard: WardId | undefined;
};

export type HuntEvent =
	{ type: 'caught' } | { type: 'found'; realm: string } | { type: 'left' | 'abandoned' };

export type HuntReply = { lines?: string[]; error?: string };

/** What the search understands. `tick` is the eye's, passed on to its round. */
export type HuntInput =
	| { type: 'tick'; dt: number }
	| { type: 'search'; realm: string; from: WardId }
	| { type: 'walk'; to: string; unseen: boolean }
	| { type: 'listen' }
	/** Give up and stay where you are. */
	| { type: 'leave' }
	/** The shell is already taking you somewhere else. */
	| { type: 'depart' };

/** Not searching, or on the streets of the city looking for a building. */
export type Stage = 'away' | 'streets';

const IDLE: HuntSnapshot = {
	realm: undefined,
	at: undefined,
	step: 0,
	sight: 'clear',
	news: '',
	heard: undefined
};

export class Hunt {
	/** Starting over or giving up works from the streets. */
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
		const streets: StateDef<Stage, HuntInput> = {
			to: ['away', 'streets'],
			child: this.sweep,
			// stopped from outside while searching: the search is over
			exit: (to) => {
				if (to !== undefined) return;
				this.set(IDLE);
				this.emit({ type: 'abandoned' });
			},
			on: {
				search: ({ realm, from }) => this.begin(realm, from),
				listen: () => this.hear(),
				walk: ({ to, unseen }) => this.take(to, unseen),
				leave: () => this.finish({ type: 'left' }),
				depart: () => this.finish({ type: 'abandoned' })
			}
		};
		this.stages = new Machine<Stage, HuntInput>({
			id: 'search',
			initial: 'away',
			states: {
				away: {
					to: ['streets'],
					enter: (from) => {
						if (!from) return;
						this.set(IDLE);
						if (this.ending) this.emit(this.ending);
						this.ending = undefined;
					},
					on: { search: ({ realm, from }) => this.begin(realm, from) }
				},
				streets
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

	/** The wards you can walk to from here. */
	get ways(): WardId[] {
		return this.state.at ? neighbours(this.state.at) : [];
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

	/** Begin looking for the building that holds `realm`, standing in ward `from`. */
	start = (realm: string, from: WardId = 'harbour') => {
		const district = districtFor(realm);
		if (!district) return false;
		this.stages.send({ type: 'search', realm, from });
		return this.state.realm === realm;
	};

	tick = (dt: number) => void this.stages.send({ type: 'tick', dt });

	/** Which way the signal comes from. Always safe: listening is not moving. */
	listen = (): HuntReply =>
		this.ask({ type: 'listen' }, 'listen: you are not searching for anything');

	/** `unseen`: the visitor is in ghost mode. */
	walk = (to: string, unseen = false): HuntReply =>
		this.ask(
			{ type: 'walk', to, unseen },
			'walk: you are not searching for anything (try: hunt experience)'
		);

	/** Give up and stay where you are. */
	leave = () => void this.stages.send({ type: 'leave' });

	/** The shell is already taking you somewhere else. */
	abandon = () => void this.stages.send({ type: 'depart' });

	private ask = (event: HuntInput, nothing: string): HuntReply => {
		this.reply = undefined;
		this.stages.send(event);
		return this.reply ?? { error: nothing };
	};

	private begin = (realm: string, from: WardId): Stage | void => {
		const district = districtFor(realm);
		if (!district) return;
		if (from === district.ward) {
			// already standing in its ward: nothing to search for
			this.emit({ type: 'found', realm });
			return;
		}
		this.catches = 0;
		this.set({ ...IDLE, realm, at: from, news: district.clue });
		return 'streets';
	};

	/** The next ward on the shortest way to the building. */
	private next = (): WardId => wayTo(this.state.at!, this.district!.ward)![0];

	private hear = () => {
		const to = this.next();
		const where = compass(this.state.at!, to);
		this.set({ heard: to });
		this.reply = {
			lines: [`the signal pulses from the ${where}, along the street to ${wardOf(to).name}.`]
		};
	};

	/** Try a street from here. */
	private take = (name: string, unseen: boolean): Stage | void => {
		const target = findWard(name);
		const here = this.state.at!;
		if (!target || !neighbours(here).includes(target.id)) {
			this.reply = {
				error: `walk: from ${wardOf(here).name} go ${this.ways.map((id) => wardOf(id).name.toLowerCase()).join(' or ')}`
			};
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
		const district = this.district!;
		const step = this.state.step + 1;
		if (target.id === district.ward) {
			this.ending = { type: 'found', realm: district.realm };
			this.set({ at: target.id, step });
			this.reply = { lines: [`you reach ${target.name}. ${district.name} is here.`] };
			return 'away';
		}
		const onWay = target.id === this.next();
		this.set({
			at: target.id,
			step,
			sight: 'clear',
			heard: undefined,
			news: onWay
				? `${target.name}. ${district.clue}`
				: `${target.name}. The signal will say if this was the way. ${district.clue}`
		});
		this.reply = { lines: [`you walk to ${target.name}.`] };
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
