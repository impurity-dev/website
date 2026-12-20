import { readable, type Readable } from 'svelte/store';
import { State, StateMachine } from '#lib/core/machine/state-machine';
import { token } from '#lib/core/lifecycle/scope';

type ViewInput = { type: 'open' } | { type: 'close' };

class MapClosedState extends State<'closed' | 'open', ViewInput> {
    readonly to = ['open'] as const;
    override on = { open: () => 'open' as const };
}

class MapOpenState extends State<'closed' | 'open', ViewInput> {
    readonly to = ['closed'] as const;
    override on = { close: () => 'closed' as const };
}

/** Whether the map is on screen, as a machine. */
class MapViewMachine extends StateMachine<'closed' | 'open', ViewInput> {
    constructor() {
        super({ id: 'map', initial: 'closed', states: { closed: new MapClosedState(), open: new MapOpenState() } });
    }
}

/** Whether the map is on screen. It only reads the city; opening it changes nothing in it. */
export class MapView {
    readonly view = new MapViewMachine();

    /** Svelte store of "is it open". */
    readonly shown: Readable<boolean> = readable(false, (set) => {
        set(this.view.is('open'));
        return this.view.onChange(({ to }) => set(to === 'open'));
    });

    constructor() {
        this.view.start();
    }

    open = () => this.view.send({ type: 'open' });
    close = () => this.view.send({ type: 'close' });
}

export const MAP_VIEW = token<MapView>('map view');
