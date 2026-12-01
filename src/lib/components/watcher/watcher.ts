import { Machine } from '$lib/machine/machine';
import { CHALLENGES, normalise, RULES, shouldIntercept, timeLimit } from './rules';

export type WatcherPhase = 'dormant' | 'stirring' | 'searching' | 'locked' | 'withdrawing';

/** What a scripted scene may have it be seen doing. */
export type ScriptedPhase = Extract<WatcherPhase, 'dormant' | 'searching' | 'locked'>;

export type Encounter = {
	/** What must be typed. */
	phrase: string;
	limit: number;
	remaining: number;
	/** Time left before the clock starts. */
	lead: number;
};

export type WatcherSnapshot = {
	phase: WatcherPhase;
	/** What brought it out: an idle sighting is harmless; an intercept is not. */
	kind: 'idle' | 'intercept' | undefined;
	/** Increments with every appearance. */
	appearance: number;
	integrity: number;
	encounter: Encounter | undefined;
	/** Integrity hit zero; stays set until `restore()`. */
	traced: boolean;
	/** Challenges and damage are switched off. */
	ghost: boolean;
};

export type WatcherEvent =
	'stirring' | 'searching' | 'gone' | 'intercept' | 'evaded' | 'seen' | 'traced' | 'scare';

export type Answer = 'evaded' | 'rejected' | 'ghosted';

type Saved = { integrity: number; ghost: boolean; since: number };

export type WatcherProps = {
	random?: () => number;
	storage?: Pick<Storage, 'getItem' | 'setItem'>;
	/** False where timed typing is unfair (touch keyboards): no interceptions. */
	canChallenge?: () => boolean;
};

export const WATCHER_KEY = 'watcher';

/**
 * The thing that is looking for you: when it appears, the timed challenges on `cd`, and
 * the visitor's signal integrity. Pure game state, advanced by `tick`; it knows nothing
 * about rendering. `subscribe` follows the Svelte store contract.
 */
export class Watcher {
	private readonly random: () => number;
	private readonly storage: WatcherProps['storage'];
	private readonly canChallenge: () => boolean;
	private readonly subscribers = new Set<(snapshot: WatcherSnapshot) => void>();
	private readonly listeners = new Set<(event: WatcherEvent) => void>();

	private state: WatcherSnapshot = {
		phase: 'dormant',
		kind: undefined,
		appearance: 0,
		integrity: RULES.maxIntegrity,
		encounter: undefined,
		traced: false,
		ghost: false
	};
	/**
	 * Left alone it goes round: dormant, stirring, searching, withdrawing. An interception
	 * locks on, as a script can from anywhere, and it can always be sent away.
	 */
	readonly phases = new Machine<WatcherPhase>({
		id: 'watcher',
		initial: 'dormant',
		states: {
			dormant: { to: ['stirring', 'searching', 'locked'] },
			stirring: { to: ['searching', 'locked', 'dormant'] },
			searching: { to: ['withdrawing', 'locked', 'dormant'] },
			locked: { to: ['withdrawing', 'searching', 'dormant'] },
			withdrawing: { to: ['dormant', 'searching', 'locked'] }
		}
	});
	private since = 0;
	private phaseTime = 0;
	private quiet = 0;
	private grace = 0;
	private travelling = 0;
	/** Time left before healing resumes. */
	private shaken = 0;
	private lastPhrase = '';

	constructor({ random = Math.random, storage, canChallenge = () => true }: WatcherProps = {}) {
		this.random = random;
		this.storage = storage;
		this.canChallenge = canChallenge;
		this.phases.start();
		this.load();
		this.quiet = this.between(RULES.firstQuiet);
	}

	snapshot = (): WatcherSnapshot => this.state;

	/**
	 * Act a part for a scripted scene: set what it is seen doing, with no game consequences.
	 * The game clock should be paused while a scene is running.
	 */
	script = (phase: ScriptedPhase) => {
		if (this.state.traced) return;
		this.phaseTime = 0;
		this.set({
			phase,
			kind: phase === 'dormant' ? undefined : 'idle',
			encounter: undefined,
			appearance: this.state.appearance + (this.state.phase === 'dormant' ? 1 : 0)
		});
	};

	/** A scripted fright: costs signal, but never takes it below `floor`. */
	scare = (damage: number, floor: number) => {
		const integrity = Math.max(
			Math.min(floor, this.state.integrity),
			this.state.integrity - damage
		);
		this.set({ integrity });
		this.emit('scare');
	};

	/** Something loud happened in the system: if it was not looking, it starts to. */
	provoke = () => {
		if (this.state.phase !== 'dormant' || this.state.traced) return;
		this.phaseTime = 0;
		this.set({ phase: 'stirring', kind: 'idle', appearance: this.state.appearance + 1 });
		this.emit('stirring');
	};

	subscribe = (run: (snapshot: WatcherSnapshot) => void) => {
		this.subscribers.add(run);
		run(this.state);
		return () => {
			this.subscribers.delete(run);
		};
	};

	on = (listener: (event: WatcherEvent) => void) => {
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	};

	tick = (dt: number) => {
		this.grace = Math.max(0, this.grace - dt);
		this.travelling = Math.max(0, this.travelling - dt);
		this.shaken = Math.max(0, this.shaken - dt);
		if (this.state.traced) return;
		const encounter = this.state.encounter;
		if (encounter) {
			const lead = Math.max(0, encounter.lead - dt);
			const remaining = encounter.remaining - Math.max(0, dt - encounter.lead);
			if (remaining <= 0) this.fail();
			else this.set({ encounter: { ...encounter, lead, remaining } });
			return;
		}
		this.heal(dt);
		this.advancePhase(dt);
	};

	/** A trip is starting. Returns true if the Watcher intercepts it. */
	travel = () => {
		const busy = this.travelling > 0 || this.state.traced;
		this.travelling = RULES.travelTimeout;
		if (busy) return false;
		// moving shakes off an idle sighting
		if (this.state.phase !== 'dormant') this.dismiss();
		if (this.state.ghost || this.grace > 0 || !this.canChallenge()) return false;
		if (!shouldIntercept(this.since, this.random)) {
			this.since++;
			this.save();
			return false;
		}
		this.since = 0;
		const phrase = this.pickPhrase();
		const limit = timeLimit(phrase);
		this.phaseTime = 0;
		this.set({
			phase: 'locked',
			kind: 'intercept',
			appearance: this.state.appearance + 1,
			encounter: { phrase, limit, remaining: limit, lead: RULES.lead }
		});
		this.save();
		this.emit('intercept');
		return true;
	};

	arrive = () => {
		// the first trip counts once it lands, so the second may be intercepted
		this.travelling = 0;
	};

	/** Input typed during an encounter. A wrong answer only costs time. */
	answer = (text: string): Answer | undefined => {
		const encounter = this.state.encounter;
		if (!encounter) return undefined;
		const typed = normalise(text);
		if (typed === 'ghost') {
			this.setGhost(true);
			return 'ghosted';
		}
		if (typed !== normalise(encounter.phrase)) return 'rejected';
		this.phaseTime = 0;
		this.set({
			encounter: undefined,
			phase: 'withdrawing',
			integrity: Math.min(RULES.maxIntegrity, this.state.integrity + RULES.reward)
		});
		this.save();
		this.emit('evaded');
		return 'evaded';
	};

	setGhost = (ghost: boolean) => {
		const escaping = ghost && this.state.encounter;
		if (escaping) this.phaseTime = 0;
		this.set({ ghost, ...(escaping ? { encounter: undefined, phase: 'withdrawing' } : {}) });
		this.save();
	};

	/** After being traced and re-identified: full integrity and a safe period. */
	restore = () => {
		this.grace = RULES.grace;
		this.travelling = 0;
		this.set({ traced: false, integrity: RULES.maxIntegrity });
		this.dismiss();
		this.save();
	};

	/** Send it away, e.g. while a cinematic or identity scan has the screen. */
	dismiss = () => {
		if (this.state.traced || this.state.encounter) return;
		this.phaseTime = 0;
		this.quiet = this.between(RULES.quiet);
		this.set({ phase: 'dormant', kind: undefined });
	};

	private fail = () => {
		this.shaken = RULES.regenDelay;
		const integrity = Math.max(0, this.state.integrity - RULES.damage);
		this.phaseTime = 0;
		this.set({ encounter: undefined, phase: 'locked', integrity, traced: integrity === 0 });
		this.save();
		this.emit('seen');
		if (integrity === 0) this.emit('traced');
	};

	private heal = (dt: number) => {
		const { integrity } = this.state;
		if (integrity >= RULES.maxIntegrity || this.shaken > 0 || this.state.phase !== 'dormant')
			return;
		const next = Math.min(RULES.maxIntegrity, integrity + dt * RULES.regenPerSecond);
		this.set({ integrity: next });
		if (Math.floor(next) !== Math.floor(integrity)) this.save();
	};

	private advancePhase = (dt: number) => {
		const { phase } = this.state;
		if (phase === 'dormant') {
			if (this.travelling > 0 || this.grace > 0) return;
			this.quiet -= dt;
			if (this.quiet > 0) return;
			this.phaseTime = 0;
			this.set({ phase: 'stirring', kind: 'idle', appearance: this.state.appearance + 1 });
			this.emit('stirring');
			return;
		}
		this.phaseTime += dt;
		if (this.phaseTime < RULES.phases[phase]) return;
		this.phaseTime = 0;
		if (phase === 'stirring') {
			this.set({ phase: 'searching' });
			this.emit('searching');
		} else if (phase === 'searching' || phase === 'locked') {
			this.set({ phase: 'withdrawing' });
		} else {
			this.dismiss();
			this.emit('gone');
		}
	};

	private pickPhrase = () => {
		const options = CHALLENGES.filter((c) => c !== this.lastPhrase);
		this.lastPhrase = options[Math.floor(this.random() * options.length) % options.length];
		return this.lastPhrase;
	};

	private between = ([low, high]: readonly [number, number]) => low + this.random() * (high - low);

	private set = (patch: Partial<WatcherSnapshot>) => {
		// every change of what it is doing goes through the machine, which may refuse it
		if (patch.phase && patch.phase !== this.phases.state) this.phases.go(patch.phase);
		this.state = { ...this.state, ...patch };
		this.subscribers.forEach((run) => run(this.state));
	};

	private emit = (event: WatcherEvent) => this.listeners.forEach((listener) => listener(event));

	private save = () => {
		const { integrity, ghost } = this.state;
		const saved: Saved = { integrity, ghost, since: this.since };
		this.storage?.setItem(WATCHER_KEY, JSON.stringify(saved));
	};

	private load = () => {
		try {
			const saved = JSON.parse(this.storage?.getItem(WATCHER_KEY) ?? 'null') as Saved | null;
			if (!saved) return;
			const integrity = Number(saved.integrity);
			if (integrity > 0 && integrity <= RULES.maxIntegrity) this.state.integrity = integrity;
			this.state.ghost = saved.ghost === true;
			if (Number.isInteger(saved.since) && saved.since >= 0) this.since = saved.since;
		} catch {
			// unreadable save: start fresh
		}
	};
}
