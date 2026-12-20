import { State, StateMachine } from '#lib/core/machine/state-machine';

/** The 3D world's life: loading, up, given up, or gone. Nothing leaves `disposed`. */
export type Lifecycle = 'loading' | 'ready' | 'failed' | 'disposed';

export type LifeEvent = { type: 'loaded' } | { type: 'failed' } | { type: 'dispose' };

class ViewportLoadingState extends State<Lifecycle, LifeEvent> {
    readonly to = ['ready', 'failed', 'disposed'] as const;
    override on = { loaded: () => 'ready' as const, failed: () => 'failed' as const, dispose: () => 'disposed' as const };
}

/** Up, or given up: the only move left is to go. */
class ViewportLiveState extends State<Lifecycle, LifeEvent> {
    readonly to = ['disposed'] as const;
    override on = { dispose: () => 'disposed' as const };
}

class ViewportDisposedState extends State<Lifecycle, LifeEvent> {
    readonly to = [] as const;
}

export class ViewportMachine extends StateMachine<Lifecycle, LifeEvent> {
    constructor() {
        const states: Record<Lifecycle, State<Lifecycle, LifeEvent>> = {
            loading: new ViewportLoadingState(),
            ready: new ViewportLiveState(),
            failed: new ViewportLiveState(),
            disposed: new ViewportDisposedState()
        };
        super({ id: 'viewport', initial: 'loading', states });
    }
}
