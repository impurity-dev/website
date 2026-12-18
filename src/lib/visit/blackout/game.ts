/**
 * The last fight: four waves against a failing city. Pure state advanced by `choose` and
 * `tick`; it knows nothing about rendering. `subscribe` follows the Svelte store
 * contract.
 *
 * There is no countdown, but trouble spreads while it is left alone. A lost wave starts
 * over, only that wave; after two losses the crew says what to try. Missing rewards make
 * it harder to read, never impossible, and `close` leaves at any moment.
 */
import { StateMachine } from '#lib/core/state-machine';
import { REWARDS, type RewardId } from '#lib/kit/rewards';
import type { AnyWave, Gauge, Node } from './wave-spec';
import { WAVES } from './waves';
import { token } from '#lib/core/scope';

export type Phase = 'closed' | 'door' | 'briefing' | 'fight' | 'lost' | 'cleared' | 'review';

/** Losses of one wave before the crew steps in unasked. */
export const MERCY_LOSSES = 2;
/** Once the crew has stepped in, trouble spreads this much more slowly. */
export const MERCY_SLOWDOWN = 0.6;
/** Longest step taken at once, so a stalled tab cannot lose the city in one frame. */
const MAX_STEP = 0.25;

export type Entry = { wave: string; action: string; label: string; say: string; mistake: boolean };

export type Choice = { id: string; label: string; detail: string | undefined; hinted: boolean };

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
export type FightInput =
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

export class Blackout {
    /**
     * The fight's own machine, which a scene starts and stops. It can be left, or walked up
     * to afresh, from anywhere.
     */
    readonly phases: StateMachine<Phase, FightInput>;
    private index = 0;
    private darkness = 0;
    private news = '';
    private mistake = false;
    private losses = 0;
    private asked = false;
    private held: readonly RewardId[] = [];
    private log: Entry[] = [];
    private state: unknown;
    private accepted = false;
    private readonly subscribers = new Set<(snapshot: Snapshot) => void>();
    private current: Snapshot;

    private readonly waves: readonly AnyWave[];

    constructor(props: BlackoutProps = {}) {
        const { waves = WAVES } = props;
        this.waves = waves;
        this.state = waves[0].init();
        const away = { leave: () => 'closed' as const, depart: () => 'closed' as const };
        const again = {
            blackout: ({ held }: { held: readonly RewardId[] }) => this.walkUp(held)
        };
        const fresh = () => this.fresh();
        this.phases = new StateMachine<Phase, FightInput>({
            id: 'fight',
            initial: 'closed',
            states: {
                closed: { to: ['door'], on: again },
                door: {
                    to: ['briefing', 'door', 'closed'],
                    enter: fresh,
                    on: { ...again, ...away, proceed: () => 'briefing' }
                },
                briefing: {
                    to: ['fight', 'door', 'closed'],
                    enter: fresh,
                    on: { ...again, ...away, proceed: () => 'fight' }
                },
                fight: {
                    to: ['lost', 'cleared', 'door', 'closed'],
                    on: {
                        ...again,
                        ...away,
                        choose: ({ id }) => this.choosing(id),
                        ask: () => this.asking(),
                        tick: ({ dt }) => this.passing(dt)
                    }
                },
                lost: {
                    to: ['briefing', 'door', 'closed'],
                    on: { ...again, ...away, proceed: () => 'briefing' }
                },
                cleared: {
                    to: ['briefing', 'review', 'door', 'closed'],
                    on: {
                        ...again,
                        ...away,
                        proceed: () => {
                            if (this.index === this.waves.length - 1) return 'review';
                            this.index++;
                            this.losses = 0;
                            return 'briefing';
                        }
                    }
                },
                review: { to: ['door', 'closed'], on: { ...again, ...away } }
            }
        });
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

    private walkUp = (held: readonly RewardId[]): Phase => {
        this.held = [...held];
        this.index = 0;
        this.log = [];
        this.losses = 0;
        return 'door';
    };

    private choosing = (id: string): Phase | void => {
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

    private asking = () => {
        if (!this.current.canAsk) return;
        this.asked = true;
        this.publish();
    };

    private passing = (dt: number): Phase | void => {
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
    private fresh = () => {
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
