import { StateMachine, type StateDef } from '#lib/core/state-machine';
import { CHALLENGES, normalise, RULES, shouldIntercept, timeLimit } from './rules';
import { Settings } from '#lib/core/settings';
import { WatcherRepository } from './watcher-repository';
import { withDefaults, type Resolved } from '#lib/core/props';

export type WatcherPhase = 'dormant' | 'stirring' | 'searching' | 'locked' | 'withdrawing';

/** What a scripted stage may have it be seen doing. */
export type ScriptedPhase = Extract<WatcherPhase, 'dormant' | 'searching' | 'locked'>;

/** What has caught you: a trip being taken, the eye on an open stretch, or a drone. */
export type Source = 'trip' | 'eye' | 'drone';

/** Something on the way that has seen you: what it throws at you, and how else to get out. */
export type Ambush = {
    source: Exclude<Source, 'trip'>;
    phrases: readonly string[];
    /** Other words that get you out of it, for no reward. */
    also?: readonly string[];
    /** False where there is no clock: the phrase waits for as long as it takes. */
    timed?: boolean;
    /** Shortens the clock: 1 is the usual time to type it, 2/3 two thirds of it. */
    window?: number;
};

export type Encounter = {
    source: Source;
    /** Other words that get you out of it, for no reward. */
    also: readonly string[];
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

export type WatcherEvent = 'stirring' | 'searching' | 'gone' | 'intercept' | 'evaded' | 'escaped' | 'seen' | 'traced' | 'scare';

export type Answer = 'evaded' | 'escaped' | 'rejected' | 'ghosted';

/** What the Watcher understands. */
export type WatchInput =
    | { type: 'tick'; dt: number }
    /** A stage has it act a part. */
    | { type: 'script'; phase: ScriptedPhase }
    | { type: 'provoke' }
    /** Send it away. A challenge or a trace cannot be dismissed. */
    | { type: 'dismiss' }
    /** A trip has been caught: lock on. */
    | { type: 'intercept' }
    /** Begin the timed challenge, now that it has locked on. */
    | { type: 'challenge' }
    | { type: 'answer'; text: string }
    /** Ghost mode came on in the middle of a challenge. */
    | { type: 'escape' }
    /** Done with this one: draw back. */
    | { type: 'withdraw' }
    | { type: 'restore' };

/** Whether it can see you. */
type Presence = 'visible' | 'ghost';
type GhostInput = { type: 'ghost'; on: boolean };

/** A challenge, once it has locked on: nothing to type, the eye opening, the clock, or traced. */
export type Trial = 'free' | 'lead' | 'timed' | 'traced';

export type WatcherProps = {
    random?: () => number;
    /** Where its standing is kept for the visit; the default keeps nothing. */
    repository: WatcherRepository;
    /** What the visitor asked of the page: timed typing on a touch screen is unfair. */
    settings?: Settings;
};

const DEFAULTS = { random: Math.random } satisfies Partial<WatcherProps>;

/**
 * The thing that is looking for you: when it appears, the timed challenges on `cd`, and
 * the visitor's signal integrity. Pure game state, advanced by `tick`; it knows nothing
 * about rendering. `subscribe` follows the Svelte store contract.
 *
 * Three machines make it up. Left alone it goes round (`phases`: dormant, stirring,
 * searching, withdrawing); an interception locks on, and while it is locked a challenge
 * runs inside it (`trial`: the eye opening, the clock, or traced). Whether it can see you
 * at all is a third, beside them (`presence`).
 */
export class Watcher {
    /** Its round, which a stage may also have it act, and which can always be sent away. */
    readonly phases: StateMachine<WatcherPhase, WatchInput>;
    /** The challenge, a child of `locked`: it lives only while it is locked on. */
    readonly trial: StateMachine<Trial, WatchInput>;
    /** Challenges and damage are switched off in `ghost`. */
    readonly presence: StateMachine<Presence, GhostInput>;
    private readonly props: Resolved<WatcherProps, typeof DEFAULTS>;
    private readonly repository: WatcherRepository;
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
    private since = 0;
    private phaseTime = 0;
    private quiet = 0;
    private grace = 0;
    private travelling = 0;
    /** Time left before healing resumes. */
    private shaken = 0;
    private lastPhrase = '';
    /** What is to be typed, once locked on. */
    private challenge: Pick<Encounter, 'source' | 'also' | 'phrase' | 'limit'> | undefined;
    /** What the last answer was. */
    private verdict: Answer | undefined;
    /** Changes made on the way into the next phase, shown together with it. */
    private pending: Partial<WatcherSnapshot> = {};
    /** Things to announce once the machine has got where it is going. */
    private later: WatcherEvent[] = [];

    constructor(props: WatcherProps) {
        this.props = withDefaults(props, DEFAULTS);
        this.repository = props.repository;
        this.load();

        const arrived = (phase: WatcherPhase) => () => this.arrived(phase);
        const dismissed = (): WatcherPhase | void => {
            this.phaseTime = 0;
            this.quiet = this.between(RULES.quiet);
            this.pending = { ...this.pending, kind: undefined };
            return 'dormant';
        };
        const common = {
            script: ({ phase }: { phase: ScriptedPhase }) => this.scripted(phase),
            intercept: () => this.intercepted()
        };
        const leaving = { ...common, dismiss: dismissed };
        const lasting =
            (phase: 'stirring' | 'searching', next: WatcherPhase, say?: WatcherEvent) =>
            ({ dt }: { dt: number }): WatcherPhase | void => {
                this.phaseTime += dt;
                if (this.phaseTime < RULES.phases[phase]) return;
                this.phaseTime = 0;
                if (say) this.later.push(say);
                return next;
            };

        this.phases = new StateMachine<WatcherPhase, WatchInput>({
            id: 'watcher',
            initial: 'dormant',
            states: {
                dormant: {
                    to: ['stirring', 'searching', 'locked'],
                    enter: (from) => from && this.arrived('dormant'),
                    on: {
                        ...common,
                        // already quiet: a dismissal only starts the quiet again
                        dismiss: () => {
                            dismissed();
                            this.commit();
                        },
                        provoke: () => this.stirred(),
                        tick: ({ dt }) => {
                            this.heal(dt);
                            if (this.travelling > 0 || this.grace > 0) return;
                            this.quiet -= dt;
                            if (this.quiet <= 0) return this.stirred();
                        }
                    }
                },
                stirring: {
                    to: ['searching', 'locked', 'dormant'],
                    enter: arrived('stirring'),
                    on: { ...leaving, tick: lasting('stirring', 'searching', 'searching') }
                },
                searching: {
                    to: ['withdrawing', 'locked', 'dormant'],
                    enter: arrived('searching'),
                    on: { ...leaving, tick: lasting('searching', 'withdrawing') }
                },
                locked: {
                    to: ['withdrawing', 'searching', 'dormant'],
                    enter: arrived('locked'),
                    child: (this.trial = this.makeTrial()),
                    on: {
                        ...leaving,
                        script: ({ phase }) => {
                            // a part being acted ends any challenge
                            if (this.trial.is('lead', 'timed')) this.trial.go('free');
                            return this.scripted(phase);
                        },
                        intercept: () => this.intercepted(),
                        // a challenge that has locked on and runs its own clock never gets here
                        tick: ({ dt }) => {
                            this.phaseTime += dt;
                            if (this.phaseTime < RULES.phases.locked) return;
                            this.phaseTime = 0;
                            return 'withdrawing';
                        },
                        withdraw: () => {
                            this.phaseTime = 0;
                            return 'withdrawing';
                        }
                    }
                },
                withdrawing: {
                    to: ['dormant', 'searching', 'locked'],
                    enter: arrived('withdrawing'),
                    on: {
                        ...leaving,
                        tick: ({ dt }) => {
                            this.phaseTime += dt;
                            if (this.phaseTime < RULES.phases.withdrawing) return;
                            this.later.push('gone');
                            return dismissed();
                        }
                    }
                }
            }
        });

        this.presence = new StateMachine<Presence, GhostInput>({
            id: 'presence',
            initial: this.state.ghost ? 'ghost' : 'visible',
            states: {
                visible: {
                    to: ['ghost'],
                    on: { ghost: ({ on }) => (on ? 'ghost' : undefined) }
                },
                ghost: {
                    to: ['visible'],
                    on: { ghost: ({ on }) => (on ? undefined : 'visible') }
                }
            }
        });
        this.presence.onChange(({ to }) => {
            this.set({ ghost: to === 'ghost' });
            this.save();
        });

        this.phases.start();
        this.presence.start();
        this.quiet = this.between(RULES.firstQuiet);
    }

    snapshot = (): WatcherSnapshot => this.state;

    /** In the safe spell after being traced, or after the opening: nothing will be asked. */
    get sheltered() {
        return this.grace > 0;
    }

    /**
     * Act a part for a scripted scene: set what it is seen doing, with no game consequences.
     * The game clock should be paused while a stage is running.
     */
    script = (phase: ScriptedPhase) => {
        if (this.state.traced) return;
        this.phaseTime = 0;
        this.phases.send({ type: 'script', phase });
    };

    /** A scripted fright: costs signal, but never takes it below `floor`. */
    scare = (damage: number, floor: number) => {
        const integrity = Math.max(Math.min(floor, this.state.integrity), this.state.integrity - damage);
        this.set({ integrity });
        this.emit('scare');
    };

    /** Something loud happened in the system: if it was not looking, it starts to. */
    provoke = () => void this.phases.send({ type: 'provoke' });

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
        this.phases.send({ type: 'tick', dt });
    };

    /** A trip is starting. Returns true if the Watcher intercepts it. */
    travel = () => {
        const busy = this.travelling > 0 || this.state.traced;
        this.travelling = RULES.travelTimeout;
        if (busy) return false;
        // moving shakes off an idle sighting
        if (this.state.phase !== 'dormant') this.dismiss();
        if (this.state.ghost || this.grace > 0 || this.props.settings?.coarsePointer) return false;
        if (!shouldIntercept(this.since, this.props.random)) {
            this.since++;
            this.save();
            return false;
        }
        this.since = 0;
        const phrase = this.pickPhrase(CHALLENGES);
        this.lock({ source: 'trip', also: [], phrase, limit: timeLimit(phrase) });
        return true;
    };

    /**
     * Something on the way has seen the visitor: a challenge, with no trip about it. Whether it is
     * fair to ask (and how often) is for whoever set the ambush; this only refuses where nothing
     * may be asked at all. True if the challenge began.
     */
    ambush = ({ source, phrases, also = [], timed = true, window = 1 }: Ambush) => {
        const { ghost, traced, encounter } = this.state;
        if (ghost || traced || encounter || this.grace > 0) return false;
        const phrase = this.pickPhrase(phrases);
        this.lock({ source, also, phrase, limit: timed ? timeLimit(phrase) * window : Infinity });
        return true;
    };

    private lock = (challenge: NonNullable<Watcher['challenge']>) => {
        this.challenge = challenge;
        this.phaseTime = 0;
        this.phases.send({ type: 'intercept' });
        this.save();
        this.emit('intercept');
    };

    arrive = () => {
        // the first trip counts once it lands, so the second may be intercepted
        this.travelling = 0;
    };

    /** Input typed during an encounter. A wrong answer only costs time. */
    answer = (text: string): Answer | undefined => {
        this.verdict = undefined;
        this.phases.send({ type: 'answer', text });
        return this.verdict;
    };

    setGhost = (ghost: boolean) => {
        this.presence.send({ type: 'ghost', on: ghost });
        if (ghost) this.phases.send({ type: 'escape' });
        this.save();
    };

    /** After being traced and re-identified: full integrity and a safe period. */
    restore = () => {
        // a challenge still open is let go: it would not be dismissed
        this.phases.send({ type: 'escape' });
        this.grace = RULES.grace;
        this.travelling = 0;
        this.set({ traced: false, integrity: RULES.maxIntegrity });
        this.phases.send({ type: 'restore' });
        this.dismiss();
        this.save();
    };

    /** Send it away, e.g. while a cinematic or identity scan has the screen. */
    dismiss = () => void this.phases.send({ type: 'dismiss' });

    /** The challenge: a child of `locked`. */
    private makeTrial = () => {
        const clock = ({ dt }: { dt: number }): Trial | void => {
            const encounter = this.state.encounter!;
            const lead = Math.max(0, encounter.lead - dt);
            const remaining = encounter.remaining - Math.max(0, dt - encounter.lead);
            if (remaining <= 0) return this.failed();
            this.set({ encounter: { ...encounter, lead, remaining } });
            if (lead === 0 && encounter.lead > 0) return 'timed';
        };
        const running = (): StateDef<Trial, WatchInput> => ({
            to: ['free', 'lead', 'timed', 'traced'],
            // the clock stopping, or the encounter being given up, leaves nothing to type
            exit: (to) => {
                if (to === 'free' || to === 'traced' || to === undefined) this.set({ encounter: undefined });
            },
            on: {
                tick: clock,
                challenge: () => this.challenged(),
                answer: ({ text }) => this.answering(text),
                escape: () => {
                    this.phases.send({ type: 'withdraw' });
                },
                // it will not be sent away while it is looking at you
                dismiss: () => {}
            }
        });
        return new StateMachine<Trial, WatchInput>({
            id: 'trial',
            initial: 'free',
            states: {
                free: {
                    to: ['lead', 'timed'],
                    enter: () => this.flush(),
                    on: { challenge: () => this.challenged() }
                },
                lead: running(),
                timed: running(),
                traced: {
                    to: ['free'],
                    enter: () => this.flush(),
                    // nothing moves, and nothing can be said, until the alias is replaced
                    on: {
                        tick: () => {},
                        dismiss: () => {},
                        script: () => {},
                        answer: () => {},
                        escape: () => {},
                        restore: () => 'free'
                    }
                }
            }
        });
    };

    /** It stirs: out in the open, if only to look. */
    private stirred = (): WatcherPhase => {
        this.phaseTime = 0;
        this.pending = {
            ...this.pending,
            kind: 'idle',
            appearance: this.state.appearance + 1
        };
        this.later.push('stirring');
        return 'stirring';
    };

    /** A stage has it act `phase`. */
    private scripted = (phase: ScriptedPhase): WatcherPhase | void => {
        this.pending = {
            ...this.pending,
            kind: phase === 'dormant' ? undefined : 'idle',
            encounter: undefined,
            appearance: this.state.appearance + (this.state.phase === 'dormant' ? 1 : 0)
        };
        if (phase !== this.phases.state) return phase;
        this.commit();
    };

    /** A trip has been caught: lock on. */
    private intercepted = (): WatcherPhase | void => {
        this.pending = {
            ...this.pending,
            kind: 'intercept',
            appearance: this.state.appearance + 1
        };
        // once locked on, and the challenge is in place to receive it
        this.phases.send({ type: 'challenge' });
        if (this.phases.is('locked')) {
            if (this.trial.is('lead', 'timed')) this.trial.go('free');
            this.commit();
            return;
        }
        return 'locked';
    };

    /** The challenge begins: the eye opens first, and the clock starts after. */
    private challenged = (): Trial | void => {
        if (!this.challenge) return;
        const challenge = this.challenge;
        this.challenge = undefined;
        this.set({ encounter: { ...challenge, remaining: challenge.limit, lead: RULES.lead } });
        return RULES.lead > 0 ? 'lead' : 'timed';
    };

    /** Time ran out on the challenge. */
    private failed = (): Trial => {
        this.shaken = RULES.regenDelay;
        const integrity = Math.max(0, this.state.integrity - RULES.damage);
        this.phaseTime = 0;
        const traced = integrity === 0;
        this.set({ encounter: undefined, integrity, traced });
        this.save();
        this.later.push('seen');
        if (traced) this.later.push('traced');
        return traced ? 'traced' : 'free';
    };

    /** Something typed during a challenge. */
    private answering = (text: string): void => {
        const encounter = this.state.encounter;
        if (!encounter) return;
        const typed = normalise(text);
        if (typed === 'ghost') {
            this.verdict = 'ghosted';
            this.setGhost(true);
            return;
        }
        if (encounter.also.includes(typed)) {
            this.verdict = 'escaped';
            this.phaseTime = 0;
            this.later.push('escaped');
            this.phases.send({ type: 'withdraw' });
            return;
        }
        if (typed !== normalise(encounter.phrase)) {
            this.verdict = 'rejected';
            return;
        }
        this.verdict = 'evaded';
        this.phaseTime = 0;
        this.set({ integrity: Math.min(RULES.maxIntegrity, this.state.integrity + RULES.reward) });
        this.save();
        this.later.push('evaded');
        this.phases.send({ type: 'withdraw' });
    };

    private heal = (dt: number) => {
        const { integrity } = this.state;
        if (integrity >= RULES.maxIntegrity || this.shaken > 0) return;
        const next = Math.min(RULES.maxIntegrity, integrity + dt * RULES.regenPerSecond);
        this.set({ integrity: next });
        if (Math.floor(next) !== Math.floor(integrity)) this.save();
    };

    private pickPhrase = (from: readonly string[]) => {
        const fresh = from.filter((c) => c !== this.lastPhrase);
        const options = fresh.length ? fresh : from;
        this.lastPhrase = options[Math.floor(this.props.random() * options.length) % options.length];
        return this.lastPhrase;
    };

    private between = ([low, high]: readonly [number, number]) => low + this.props.random() * (high - low);

    /** Show the changes made, where no new phase is there to carry them. */
    private commit = () => {
        const changes = this.pending;
        this.pending = {};
        this.set(changes);
    };

    /** In the next phase: its changes, shown together, then what it has to announce. */
    private arrived = (phase: WatcherPhase) => {
        const changes = this.pending;
        this.pending = {};
        this.set({ ...changes, phase });
        this.flush();
    };

    private flush = () => {
        const events = this.later;
        this.later = [];
        events.forEach(this.emit);
    };

    private set = (patch: Partial<WatcherSnapshot>) => {
        this.state = { ...this.state, ...patch };
        this.subscribers.forEach((run) => run(this.state));
    };

    private emit = (event: WatcherEvent) => this.listeners.forEach((listener) => listener(event));

    private save = () => {
        const { integrity, ghost } = this.state;
        this.repository.save({ integrity, ghost, since: this.since });
    };

    private load = () => {
        const saved = this.repository.load();
        if (!saved) return;
        const integrity = Number(saved.integrity);
        if (integrity > 0 && integrity <= RULES.maxIntegrity) this.state.integrity = integrity;
        this.state.ghost = saved.ghost === true;
        if (Number.isInteger(saved.since) && (saved.since as number) >= 0) this.since = saved.since as number;
    };
}
