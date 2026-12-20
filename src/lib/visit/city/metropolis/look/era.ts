import { State, StateMachine } from '#lib/core/machine/state-machine';
import type { Era } from '#lib/engine/scene/realm';

class EraMetropolisState extends State<Era, { type: Era }> {
    readonly to = ['necropolis'] as const;
    override on = { necropolis: () => 'necropolis' as const };
}

class EraNecropolisState extends State<Era, { type: Era }> {
    readonly to = ['metropolis'] as const;
    override on = { metropolis: () => 'metropolis' as const };
}

/** Which city stands: the metropolis, or the necropolis it is swapped for. */
export class EraMachine extends StateMachine<Era, { type: Era }> {
    constructor() {
        super({ id: 'era', initial: 'metropolis', states: { metropolis: new EraMetropolisState(), necropolis: new EraNecropolisState() } });
    }
}
