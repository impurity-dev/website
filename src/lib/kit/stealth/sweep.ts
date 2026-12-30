/**
 * Moving unseen: the eye turns on a fixed round, and you go while it looks away. The
 * opening and the district search both play by this.
 */
import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';
import { MAX_STEP } from '#lib/core/data/time';
import type { ScriptedPhase } from '#lib/kit/watcher';

/** What the eye is doing as you try to move. */
export type Sight = 'clear' | 'turning' | 'sweeping';

/** Seconds of each part of the eye's sweep on the approach. */
export type Timing = {
    readonly clear: number;
    readonly turning: number;
    readonly sweeping: number;
};
export const SWEEP: Timing = { clear: 4.5, turning: 1.4, sweeping: 2.8 };
export const SWEEP_PERIOD = SWEEP.clear + SWEEP.turning + SWEEP.sweeping;

export const sightAt = (clock: number): Sight => {
    const at = clock % SWEEP_PERIOD;
    if (at < SWEEP.clear) return 'clear';
    return at < SWEEP.clear + SWEEP.turning ? 'turning' : 'sweeping';
};

/** Seconds into the turn that a move still counts as made while it was looking away. */
export const REACTION_GRACE = 0.6;

/** What the eye is seen doing in the world, for each part of its round. */
export const EYE_ACTS: Record<Sight, ScriptedPhase> = {
    clear: 'dormant',
    turning: 'searching',
    sweeping: 'locked'
};

export type SweepEvent = { type: 'tick'; dt: number } | { type: 'reset' };

const NEXT: Record<Sight, Sight> = { clear: 'turning', turning: 'sweeping', sweeping: 'clear' };

export type SweepProps = {
    timing?: Timing;
};

/** What a part of the round does to the sweep. */
type SweepBody = { elapsed: number; before: Sight | undefined; sights: StateMachine<Sight, SweepEvent> };

type SweepSightStateProps = { sight: Sight; body: SweepBody; timing: Timing };

/** One part of the eye's round: it runs its time and goes on to the next. */
class SweepSightState extends State<Sight, SweepEvent> {
    readonly to: readonly Sight[];
    override on: Handlers<Sight, SweepEvent>;

    constructor(private readonly props: SweepSightStateProps) {
        super();
        const { sight, body, timing } = props;
        this.to = [NEXT[sight], 'clear'];
        this.on = {
            tick: ({ dt }) => {
                body.elapsed += Math.min(MAX_STEP, dt);
                if (body.elapsed < timing[sight]) return;
                body.elapsed -= timing[sight];
                // a long step may carry on into the part after
                body.sights.send({ type: 'tick', dt: 0 });
                return NEXT[sight];
            },
            reset: () => {
                body.elapsed = 0;
                return sight === 'clear' ? undefined : 'clear';
            }
        };
    }

    override enter(from: Sight | undefined) {
        this.props.body.before = from;
    }
}

type SweepMachineProps = { body: SweepBody; timing: Timing };

/** The eye's round: clear, turning, sweeping. */
class SweepMachine extends StateMachine<Sight, SweepEvent> {
    constructor(props: SweepMachineProps) {
        const { body, timing } = props;
        super({
            id: 'sweep',
            initial: 'clear',
            states: {
                clear: new SweepSightState({ sight: 'clear', body, timing }),
                turning: new SweepSightState({ sight: 'turning', body, timing }),
                sweeping: new SweepSightState({ sight: 'sweeping', body, timing })
            }
        });
    }
}

/**
 * The eye's round as a machine: clear, then turning, then looking, over and over. A child
 * of whatever is being sneaked through (a stretch of the approach, a fork in a district),
 * so leaving that place and coming back starts the round afresh.
 */
export class Sweep {
    readonly sights: SweepMachine;
    /** Seconds into the current part of the round. */
    elapsed = 0;
    /** What it was doing just before, for the forgiveness of a move made as it turned. */
    before: Sight | undefined;
    /** Seconds into the round at which each part begins. */
    private readonly starts: Record<Sight, number>;

    private readonly timing: Timing;

    constructor(props: SweepProps = {}) {
        const { timing = SWEEP } = props;
        this.timing = timing;
        this.starts = { clear: 0, turning: timing.clear, sweeping: timing.clear + timing.turning };
        this.sights = new SweepMachine({
            body: this,
            timing
        });
    }

    /** What the eye is doing now. */
    get sight() {
        return this.sights.state;
    }

    /** Seconds into the part of the round it is in. */
    get since() {
        return this.elapsed;
    }

    /** Seconds into the whole round, for the meter. */
    get clock() {
        return this.starts[this.sights.state] + this.elapsed;
    }

    /**
     * A move now would be seen. Grace only forgives being late: it reading clear is always
     * safe, and a turn that has only just begun does not count yet.
     */
    get seen() {
        const sight = this.sights.state;
        return sight !== 'clear' && (this.before !== 'clear' || this.elapsed >= REACTION_GRACE);
    }

    /** Back to the start of the round. */
    reset = () => void this.sights.send({ type: 'reset' });

    /** StateMachine child contract: the round begins when its place does. */
    start = () => {
        this.elapsed = 0;
        this.before = undefined;
        this.sights.start();
    };
    stop = () => this.sights.stop();
    offer = (event: SweepEvent) => this.sights.offer(event);
    path = () => this.sights.path();
}
