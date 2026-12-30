/**
 * The shot (docs/machines/watcher-and-fight.md): what typing a kill word sets going. The deck
 * charges (a ring gathers at the centre of the screen), fires, the target dissolves into the beam's
 * colour, the arm recoils and the charge refills. A kill typed meanwhile is lost, never queued.
 * Pure: the story says what it means; the visor, the arm and the street show it.
 */
import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';

/** What comes at you: a husk going for you, or a thing hurled at you. */
export type ThreatKind = 'attacking' | 'hurled';

export type ShotPhase = 'idle' | 'charging' | 'holding' | 'firing' | 'dissolving' | 'recoiling' | 'recharging';

type Timed = Exclude<ShotPhase, 'idle'>;

/** Seconds each part of a shot takes at the usual pace (shorter by leg: `quickness`). */
export const SHOT: Readonly<Record<Timed, number>> = {
    // the arm pulls back and the charge powers in, holds a beat, then the beam blasts and the body breaks up
    charging: 1.2,
    holding: 0.5,
    firing: 0.25,
    // as long as the dissolve itself (`DISSOLVE.seconds`): the deck stays on it, and nothing sets off, till the body is gone
    dissolving: 1.1,
    recoiling: 0.3,
    recharging: 0.6
};

/** A punch (the right arm, no deck): the same moves, most of them over in a moment. */
export const PUNCH: Readonly<Record<Timed, number>> = {
    // the fist is drawn back and driven out in this time: it lands as the arm is fully out (`strike`, in `player/body/acts.ts`)
    charging: 0.33,
    holding: 0,
    firing: 0.05,
    dissolving: 0,
    recoiling: 0.1,
    recharging: 0.1
};

/** The share of its pace the world keeps while a shot charges. */
export const CHARGE_SLOW = 0.6;

/** What a shot is at: the slots it takes (one, or all in reach for a swarm) and the first one's PID. */
export type ShotTarget = { slots: readonly number[]; pid: number; /** A blow of the right hand, not a shot of the deck. */ punch?: boolean };

export type ShotEvent =
    /** A kill word typed, a target in reach. */
    | { type: 'kill'; target: ShotTarget }
    /** The target left (`cd`, evaded) before the shot was away. */
    | { type: 'lost' }
    | { type: 'tick'; dt: number };

const NEXT: Readonly<Record<Timed, ShotPhase>> = {
    charging: 'holding',
    holding: 'firing',
    firing: 'dissolving',
    dissolving: 'recoiling',
    recoiling: 'recharging',
    recharging: 'idle'
};

type ShotBody = { shot: Shot };

type ShotIdleStateProps = ShotBody;

/** Ready: a kill typed starts the charge. */
class ShotIdleState extends State<ShotPhase, ShotEvent> {
    readonly to = ['charging'] as const;
    override on: Handlers<ShotPhase, ShotEvent>;

    constructor(private readonly props: ShotIdleStateProps) {
        super();
        this.on = {
            kill: ({ target }) => {
                this.props.shot.target = target;
                return 'charging';
            }
        };
    }

    override enter() {
        this.props.shot.since = 0;
        this.props.shot.target = undefined;
    }
}

type ShotRunningStateProps = ShotBody & { phase: Timed };

/** One timed part of the shot: it runs its seconds, then the next begins. A kill typed now is lost. */
class ShotRunningState extends State<ShotPhase, ShotEvent> {
    readonly to: readonly ShotPhase[];
    override on: Handlers<ShotPhase, ShotEvent>;

    constructor(private readonly props: ShotRunningStateProps) {
        super();
        const { shot, phase } = props;
        const next = NEXT[phase];
        this.to = phase === 'charging' || phase === 'holding' ? [next, 'idle'] : [next];
        this.on = {
            tick: ({ dt }) => ((shot.since += dt) >= shot.seconds(phase) ? next : undefined),
            kill: () => {
                shot.ignored += 1;
                return undefined;
            },
            // only a shot not yet away can be lost (once it fires, it lands)
            lost: () => (phase === 'charging' || phase === 'holding' ? 'idle' : undefined)
        };
    }

    override enter() {
        this.props.shot.since = 0;
    }
}

type ShotMachineProps = ShotBody;

class ShotMachine extends StateMachine<ShotPhase, ShotEvent> {
    constructor(props: ShotMachineProps) {
        const running = (phase: Timed) => new ShotRunningState({ ...props, phase });
        super({
            id: 'shot',
            initial: 'idle',
            states: {
                idle: new ShotIdleState(props),
                charging: running('charging'),
                holding: running('holding'),
                firing: running('firing'),
                dissolving: running('dissolving'),
                recoiling: running('recoiling'),
                recharging: running('recharging')
            }
        });
    }
}

export type ShotProps = {
    /** The share of its usual time each part takes (quicker later in the chase). */
    quickness?: number;
};

export class Shot {
    readonly machine: ShotMachine;
    readonly quickness: number;
    /** What it is at, from the kill typed until it is ready again. */
    target: ShotTarget | undefined;
    /** Seconds into the part it is in. */
    since = 0;
    /** Kills typed while it was busy (lost, not queued). */
    ignored = 0;

    constructor(props: ShotProps = {}) {
        this.quickness = props.quickness ?? 1;
        this.machine = new ShotMachine({ shot: this });
        this.machine.start();
    }

    get phase(): ShotPhase {
        return this.machine.state;
    }

    get idle() {
        return this.machine.is('idle');
    }

    /** Seconds a part takes for what it is at (a punch's are short), at this leg's pace. */
    seconds = (phase: Timed) => (this.target?.punch ? PUNCH : SHOT)[phase] * (phase === 'dissolving' ? 1 : this.quickness);

    /** How far into the part it is, 0..1 (the ring that gathers, the dissolve). */
    get progress() {
        const phase = this.phase;
        return phase === 'idle' ? 0 : Math.min(1, this.since / Math.max(1e-6, this.seconds(phase)));
    }

    /** The share of its pace the world keeps now: slowed while the charge gathers and holds, unless it is a blow. */
    get pace() {
        return this.machine.is('charging', 'holding') && !this.target?.punch ? CHARGE_SLOW : 1;
    }

    send = (event: ShotEvent) => this.machine.send(event);
}
