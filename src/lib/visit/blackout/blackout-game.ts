/**
 * The last fight: four waves against a failing city. Pure state advanced by `choose` and
 * `tick`; it knows nothing about rendering. `subscribe` follows the Svelte store
 * contract.
 *
 * There is no countdown, but trouble spreads while it is left alone. A lost wave starts
 * over, only that wave; after two losses the crew says what to try. Missing rewards make
 * it harder to read, never impossible, and `close` leaves at any moment.
 */
import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';
import { REWARDS, type RewardId } from '#lib/kit/rewards';
import type { AnyWave, Gauge, Node } from '#lib/visit/blackout/waves/wave-spec';
import { WAVES } from '#lib/visit/blackout/waves/waves';
import { token } from '#lib/core/lifecycle/scope';

export type Phase = 'closed' | 'door' | 'briefing' | 'fight' | 'lost' | 'cleared' | 'review';

/** Losses of one wave before the crew steps in unasked. */
export const MERCY_LOSSES = 2;
/** Once the crew has stepped in, trouble spreads this much more slowly. */
const MERCY_SLOWDOWN = 0.6;
/** Longest step taken at once, so a stalled tab cannot lose the city in one frame. */
const MAX_STEP = 0.25;

export type Entry = { wave: string; action: string; label: string; say: string; mistake: boolean };

type Choice = { id: string; label: string; detail: string | undefined; hinted: boolean };

export type Snapshot = {
    phase: Phase;
    wave: number;
    /** Percent of the city gone dark in this wave. */
    darkness: number;
    /** The latest thing that happened. */
    news: string;
    mistake: boolean;
    gauges: Gauge[];
    nodes: Node[];
    choices: Choice[];
    held: readonly RewardId[];
    losses: number;
    /** A hint can be asked for. */
    canAsk: boolean;
    log: readonly Entry[];
};

/** What the fight understands. `blackout` is how the director asks for it too. */
type FightInput =
    /** Walk up to the fight, carrying what was collected: from anywhere, back to the door. */
    | { type: 'blackout'; held: readonly RewardId[] }
    /** Move on from the door, a briefing, a lost wave or a cleared one. */
    | { type: 'proceed' }
    | { type: 'choose'; id: string }
    | { type: 'ask' }
    | { type: 'tick'; dt: number }
    /** Step away (the shell travels). */
    | { type: 'leave' }
    | { type: 'depart' };

export type BlackoutProps = {
    waves?: readonly AnyWave[];
};

type FightBody = { blackout: Blackout };

const away = { leave: () => 'closed' as const, depart: () => 'closed' as const };

/** What walks the visitor up to the fight afresh, from anywhere. */
const again = (blackout: Blackout): Handlers<Phase, FightInput> => ({
    blackout: ({ held }) => blackout.walkUp(held)
});

type FightClosedStateProps = FightBody;

/** Not at the fight: a walk up to it starts it. */
class FightClosedState extends State<Phase, FightInput> {
    readonly to = ['door'] as const;
    override on: Handlers<Phase, FightInput>;

    constructor(props: FightClosedStateProps) {
        super();
        this.on = again(props.blackout);
    }
}

type FightArrivalStateProps = FightBody & { on: Phase; to: readonly Phase[] };

/** At the door (`door`), or being briefed (`briefing`): a wave begins afresh on arriving. */
class FightArrivalState extends State<Phase, FightInput> {
    readonly to: readonly Phase[];
    override on: Handlers<Phase, FightInput>;

    constructor(private readonly props: FightArrivalStateProps) {
        super();
        this.to = props.to;
        this.on = { ...again(props.blackout), ...away, proceed: () => props.on };
    }

    override enter() {
        this.props.blackout.fresh();
    }
}

type FightFightingStateProps = FightBody;

/** The wave is on. */
class FightFightingState extends State<Phase, FightInput> {
    readonly to = ['lost', 'cleared', 'door', 'closed'] as const;
    override on: Handlers<Phase, FightInput>;

    constructor(props: FightFightingStateProps) {
        super();
        const { blackout } = props;
        this.on = {
            ...again(blackout),
            ...away,
            choose: ({ id }) => blackout.choosing(id),
            ask: () => blackout.asking(),
            tick: ({ dt }) => blackout.passing(dt)
        };
    }
}

type FightLostStateProps = FightBody;

class FightLostState extends State<Phase, FightInput> {
    readonly to = ['briefing', 'door', 'closed'] as const;
    override on: Handlers<Phase, FightInput>;

    constructor(props: FightLostStateProps) {
        super();
        this.on = { ...again(props.blackout), ...away, proceed: () => 'briefing' };
    }
}

type FightClearedStateProps = FightBody;

class FightClearedState extends State<Phase, FightInput> {
    readonly to = ['briefing', 'review', 'door', 'closed'] as const;
    override on: Handlers<Phase, FightInput>;

    constructor(props: FightClearedStateProps) {
        super();
        const { blackout } = props;
        this.on = {
            ...again(blackout),
            ...away,
            proceed: () => {
                if (blackout.index === blackout.waves.length - 1) return 'review';
                blackout.index++;
                blackout.losses = 0;
                return 'briefing';
            }
        };
    }
}

type FightReviewStateProps = FightBody;

class FightReviewState extends State<Phase, FightInput> {
    readonly to = ['door', 'closed'] as const;
    override on: Handlers<Phase, FightInput>;

    constructor(props: FightReviewStateProps) {
        super();
        this.on = { ...again(props.blackout), ...away };
    }
}

type FightMachineProps = FightBody;

/** The fight's phases: closed, door, briefing, fight, lost, cleared, review. */
class FightMachine extends StateMachine<Phase, FightInput> {
    constructor(props: FightMachineProps) {
        super({
            id: 'fight',
            initial: 'closed',
            states: {
                closed: new FightClosedState(props),
                door: new FightArrivalState({ ...props, on: 'briefing', to: ['briefing', 'door', 'closed'] }),
                briefing: new FightArrivalState({ ...props, on: 'fight', to: ['fight', 'door', 'closed'] }),
                fight: new FightFightingState(props),
                lost: new FightLostState(props),
                cleared: new FightClearedState(props),
                review: new FightReviewState(props)
            }
        });
    }
}

export class Blackout {
    /**
     * The fight's own machine, which a scene starts and stops. It can be left, or walked up
     * to afresh, from anywhere.
     */
    readonly phases: FightMachine;
    index = 0;
    private darkness = 0;
    private news = '';
    private mistake = false;
    losses = 0;
    private asked = false;
    private held: readonly RewardId[] = [];
    private log: Entry[] = [];
    private state: unknown;
    private accepted = false;
    private readonly subscribers = new Set<(snapshot: Snapshot) => void>();
    private current: Snapshot;

    readonly waves: readonly AnyWave[];

    constructor(props: BlackoutProps = {}) {
        const { waves = WAVES } = props;
        this.waves = waves;
        this.state = waves[0].init();
        this.phases = new FightMachine({ blackout: this });
        // whatever the phase changes to, those watching are told, once it has
        this.phases.onChange(() => this.publish());
        this.phases.start();
        this.current = this.build();
    }

    snapshot = () => this.current;

    subscribe = (run: (snapshot: Snapshot) => void) => {
        this.subscribers.add(run);
        run(this.current);
        return () => {
            this.subscribers.delete(run);
        };
    };

    private get phase() {
        return this.phases.state;
    }

    get open() {
        return this.phase !== 'closed';
    }

    get spec() {
        return this.waves[this.index];
    }

    get missing() {
        return REWARDS.filter((r) => !this.held.includes(r.id));
    }

    /** Walk up to the fight, carrying whatever was collected. */
    enter = (held: readonly RewardId[]) => void this.phases.send({ type: 'blackout', held });

    close = () => {
        if (this.open) this.phases.send({ type: 'leave' });
        else this.publish();
    };

    /** From the door, straight to a wave's briefing, or to the review after them all (the admin map). */
    jump = (to: number | 'review') => {
        if (!this.phases.is('door')) return;
        this.index = to === 'review' ? this.waves.length - 1 : to;
        this.phases.go('briefing');
        if (to !== 'review') return;
        this.phases.go('fight');
        this.phases.go('cleared');
        this.phases.go('review');
    };

    /** Move on from the door, a briefing, a lost wave or a cleared one. */
    proceed = () => void this.phases.send({ type: 'proceed' });

    choose = (id: string) => {
        this.accepted = false;
        this.phases.send({ type: 'choose', id });
        return this.accepted;
    };

    ask = () => void this.phases.send({ type: 'ask' });

    tick = (dt: number) => void this.phases.send({ type: 'tick', dt });

    walkUp = (held: readonly RewardId[]): Phase => {
        this.held = [...held];
        this.index = 0;
        this.log = [];
        this.losses = 0;
        return 'door';
    };

    choosing = (id: string): Phase | void => {
        const action = this.spec.actions.find((a) => a.id === id);
        if (!action || (action.when && !action.when(this.state))) return;
        this.accepted = true;
        const { say, harm = 0 } = action.run(this.state);
        this.news = say;
        this.mistake = harm > 0;
        this.asked = false;
        this.log.push({
            wave: this.spec.id,
            action: id,
            label: action.label,
            say,
            mistake: harm > 0
        });
        this.spread(harm);
        return this.settled();
    };

    asking = () => {
        if (!this.current.canAsk) return;
        this.asked = true;
        this.publish();
    };

    passing = (dt: number): Phase | void => {
        const step = Math.min(MAX_STEP, Math.max(0, dt));
        const event = this.spec.tick(this.state, step);
        if (event) {
            this.news = event;
            this.mistake = false;
        }
        this.spread(this.spec.harm(this.state) * step);
        return this.settled();
    };

    private spread = (harm: number) => {
        const pace = this.losses >= MERCY_LOSSES ? MERCY_SLOWDOWN : 1;
        this.darkness = Math.min(100, this.darkness + harm * pace);
    };

    /** Where the fight goes next, if it has been lost or won; else those watching see it. */
    private settled = (): Phase | undefined => {
        if (this.darkness >= 100) {
            this.losses++;
            return 'lost';
        }
        if (this.spec.solved(this.state)) return 'cleared';
        this.publish();
    };

    /** A wave begins afresh, at the door or a briefing. */
    fresh = () => {
        this.state = this.spec.init();
        this.darkness = 0;
        this.news = '';
        this.mistake = false;
        this.asked = false;
    };

    private build = (): Snapshot => {
        const spec = this.spec;
        const mercy = this.losses >= MERCY_LOSSES;
        const hint = mercy || this.asked ? spec.hint(this.state) : undefined;
        const kit = this.held.includes('kit');
        return {
            phase: this.phase,
            wave: this.index,
            darkness: this.darkness,
            news: this.news,
            mistake: this.mistake,
            gauges: spec.gauges(this.state),
            nodes: spec.nodes(this.state),
            choices: spec.actions
                .filter((a) => !a.when || a.when(this.state))
                .map((a) => ({
                    id: a.id,
                    label: a.label,
                    detail: kit ? a.detail : undefined,
                    hinted: a.id === hint
                })),
            held: this.held,
            losses: this.losses,
            canAsk: this.held.includes('line') && !mercy,
            log: [...this.log]
        };
    };

    private publish = () => {
        this.current = this.build();
        this.subscribers.forEach((run) => run(this.current));
    };
}

export const BLACKOUT = token<Blackout>('blackout');
