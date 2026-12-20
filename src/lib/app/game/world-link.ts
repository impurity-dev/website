import { State, StateMachine } from '#lib/core/machine/state-machine';

export type WorldLinkEvent = { type: 'up' | 'down' };
type Link = 'down' | 'up';

class WorldDownState extends State<Link, WorldLinkEvent> {
    readonly to = ['up'] as const;
    override on = { up: () => 'up' as const };
}

class WorldUpState extends State<Link, WorldLinkEvent> {
    readonly to = ['down'] as const;
    override on = { down: () => 'down' as const };
}

/** Whether the 3D world has come up (or given up): it loads behind the identity scan. */
export class WorldLinkMachine extends StateMachine<Link, WorldLinkEvent> {
    constructor() {
        super({ id: 'world-link', initial: 'down', states: { down: new WorldDownState(), up: new WorldUpState() } });
    }
}
