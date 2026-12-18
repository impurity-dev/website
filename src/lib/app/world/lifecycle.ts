import { StateMachine } from '#lib/core/state-machine';

/** The 3D world's life: loading, up, given up, or gone. Nothing leaves `disposed`. */
export type Lifecycle = 'loading' | 'ready' | 'failed' | 'disposed';

export type LifeEvent = { type: 'loaded' } | { type: 'failed' } | { type: 'dispose' };

export const createLifecycle = () =>
    new StateMachine<Lifecycle, LifeEvent>({
        id: 'viewport',
        initial: 'loading',
        states: {
            loading: {
                to: ['ready', 'failed', 'disposed'],
                on: { loaded: () => 'ready', failed: () => 'failed', dispose: () => 'disposed' }
            },
            ready: { to: ['disposed'], on: { dispose: () => 'disposed' } },
            failed: { to: ['disposed'], on: { dispose: () => 'disposed' } },
            disposed: { to: [] }
        }
    });
