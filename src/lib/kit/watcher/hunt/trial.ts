import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';
import type { GhostInput, Presence, Trial, WatchInput, WatcherStateProps } from '#lib/kit/watcher/watcher';

type TrialFreeStateProps = WatcherStateProps;

/** No challenge: it may set one. */
class TrialFreeState extends State<Trial, WatchInput> {
    readonly to = ['lead', 'timed'] as const;
    override on: Handlers<Trial, WatchInput>;

    constructor(private readonly props: TrialFreeStateProps) {
        super();
        this.on = { challenge: () => props.watcher.challenged() };
    }

    override enter() {
        this.props.watcher.flush();
    }
}

type TrialRunningStateProps = WatcherStateProps;

/** The eye opening (`lead`) or the clock running (`timed`). */
class TrialRunningState extends State<Trial, WatchInput> {
    readonly to = ['free', 'lead', 'timed', 'traced'] as const;
    override on: Handlers<Trial, WatchInput>;

    constructor(private readonly props: TrialRunningStateProps) {
        super();
        const { watcher } = props;
        this.on = {
            tick: watcher.clock,
            challenge: () => watcher.challenged(),
            answer: ({ text }) => watcher.answering(text),
            escape: () => {
                watcher.phases.send({ type: 'withdraw' });
            },
            // it will not be sent away while it is looking at you
            dismiss: () => {}
        };
    }

    // the clock stopping, or the encounter being given up, leaves nothing to type
    override exit(to: Trial | undefined) {
        if (to === 'free' || to === 'traced' || to === undefined) this.props.watcher.set({ encounter: undefined });
    }
}

type TrialTracedStateProps = WatcherStateProps;

/** Traced: nothing moves, and nothing can be said, until the alias is replaced. */
class TrialTracedState extends State<Trial, WatchInput> {
    readonly to = ['free'] as const;
    override on: Handlers<Trial, WatchInput> = {
        tick: () => {},
        dismiss: () => {},
        script: () => {},
        answer: () => {},
        escape: () => {},
        restore: () => 'free'
    };

    constructor(private readonly props: TrialTracedStateProps) {
        super();
    }

    override enter() {
        this.props.watcher.flush();
    }
}

type TrialMachineProps = WatcherStateProps;

/** The challenge: a child of `locked`. */
export class TrialMachine extends StateMachine<Trial, WatchInput> {
    constructor(props: TrialMachineProps) {
        super({
            id: 'trial',
            initial: 'free',
            states: { free: new TrialFreeState(props), lead: new TrialRunningState(props), timed: new TrialRunningState(props), traced: new TrialTracedState(props) }
        });
    }
}

class PresenceVisibleState extends State<Presence, GhostInput> {
    readonly to = ['ghost'] as const;
    override on = { ghost: ({ on }: GhostInput) => (on ? ('ghost' as const) : undefined) };
}

class PresenceGhostState extends State<Presence, GhostInput> {
    readonly to = ['visible'] as const;
    override on = { ghost: ({ on }: GhostInput) => (on ? undefined : ('visible' as const)) };
}

type PresenceMachineProps = { ghost: boolean };

/** Whether it can see you at all: challenges and damage are off in `ghost`. */
export class PresenceMachine extends StateMachine<Presence, GhostInput> {
    constructor(props: PresenceMachineProps) {
        super({ id: 'presence', initial: props.ghost ? 'ghost' : 'visible', states: { visible: new PresenceVisibleState(), ghost: new PresenceGhostState() } });
    }
}
