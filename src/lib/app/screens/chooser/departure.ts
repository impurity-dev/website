/**
 * Leaving the landing page by choosing a card: one short sequence that is the same whichever card
 * it is. It is a machine with two states; going to `leaving` plans the dissolve and, after
 * `LEAVE_MS`, does what was chosen. Under reduced motion it does it at once.
 */
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { writable } from 'svelte/store';
import { State, StateMachine } from '#lib/core/machine/state-machine';
import type { CardName } from './cards';
import type { DissolvePlan } from '#lib/app/screens/chooser/dissolve/dissolve';
import type { Settings } from '#lib/core/runtime/settings';

/** How long the sequence lasts before the choice is made. */
export const LEAVE_MS = 800;

export type DepartureState = {
    leaving: boolean;
    chosen: CardName | undefined;
    plan: DissolvePlan | undefined;
};

/** What the departure needs. */
export type DepartureProps = {
    /** What the visitor asked of the page. */
    settings: Settings;
};

type Leave = 'idle' | 'leaving';

class DepartureIdleState extends State<Leave> {
    readonly to = ['leaving'] as const;
}

class DepartureLeavingState extends State<Leave> {
    readonly to = [] as const;
}

/** Whether the chooser is on its way out. */
class DepartureMachine extends StateMachine<Leave> {
    constructor() {
        super({ id: 'departure', initial: 'idle', states: { idle: new DepartureIdleState(), leaving: new DepartureLeavingState() } });
    }
}

export class Departure extends Lifecycle {
    private readonly machine = new DepartureMachine();
    private readonly state = writable<DepartureState>({
        leaving: false,
        chosen: undefined,
        plan: undefined
    });
    /** A store of whether it is leaving, which card was chosen, and what the dissolve is to be. */
    readonly subscribe = this.state.subscribe;

    constructor(private readonly props: DepartureProps) {
        super();
        this.machine.start();
        this.ownSubscriber(this.machine.stop);
    }

    /**
     * Begin leaving by `card`: `prepare` makes the plan (it measures the page now), `go` is done when
     * the sequence is over. Nothing happens if it is already leaving.
     */
    begin = (card: CardName, prepare: () => DissolvePlan, go: () => void) => {
        if (this.machine.is('leaving')) return;
        if (this.props.settings.reducedMotion) return go();
        this.state.set({ leaving: true, chosen: card, plan: prepare() });
        this.machine.go('leaving');
        const timer = setTimeout(go, LEAVE_MS);
        this.ownSubscriber(() => clearTimeout(timer));
    };
}
