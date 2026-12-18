import { StateMachine } from '#lib/core/state-machine';

/** What the scan overlay is doing: looking for the subject, reading them, naming them, done. */
export type ScanPhase = 'acquire' | 'analyze' | 'alias' | 'granted';

/** Only ever forward. */
export const createScanPhases = () =>
    new StateMachine<ScanPhase, { type: 'next' }>({
        id: 'scan-phase',
        initial: 'acquire',
        states: {
            acquire: { to: ['analyze'], on: { next: () => 'analyze' } },
            analyze: { to: ['alias'], on: { next: () => 'alias' } },
            alias: { to: ['granted'], on: { next: () => 'granted' } },
            granted: { to: [] }
        }
    });
