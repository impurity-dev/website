import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';

/** What the scan overlay is doing: looking for the subject, reading them, naming them, done. */
export type ScanPhase = 'acquire' | 'analyze' | 'alias' | 'granted';

type Next = { type: 'next' };

type ScanPhaseStateProps = { onward: ScanPhase | undefined };

/** One phase of the scan: only ever on to the next. */
class ScanPhaseState extends State<ScanPhase, Next> {
    readonly to: readonly ScanPhase[];
    override on: Handlers<ScanPhase, Next> = {};

    constructor(props: ScanPhaseStateProps) {
        super();
        const { onward } = props;
        this.to = onward ? [onward] : [];
        if (onward) this.on = { next: () => onward };
    }
}

/** Only ever forward. */
export class ScanPhaseMachine extends StateMachine<ScanPhase, Next> {
    constructor() {
        super({
            id: 'scan-phase',
            initial: 'acquire',
            states: {
                acquire: new ScanPhaseState({ onward: 'analyze' }),
                analyze: new ScanPhaseState({ onward: 'alias' }),
                alias: new ScanPhaseState({ onward: 'granted' }),
                granted: new ScanPhaseState({ onward: undefined })
            }
        });
    }
}
