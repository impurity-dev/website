/** States written inline, for tests of the machine and of what is built on it. */
import { State, StateMachine, statesOf, type Handlers, type Part, type StateMachineEvent } from '#lib/core/machine/state-machine';

/** A state written inline, for a test: where it may go, what it does on the way in and out, what it holds. */
export type Def<S extends string, E extends StateMachineEvent> = {
    to: readonly S[];
    enter?: (from: S | undefined) => void;
    exit?: (to: S | undefined) => void;
    on?: Handlers<S, E>;
    child?: Part;
};

class TestState<S extends string, E extends StateMachineEvent> extends State<S, E> {
    readonly to: readonly S[];
    override on?: Handlers<S, E>;
    override readonly child?: Part;

    constructor(private readonly def: Def<S, E>) {
        super();
        this.to = def.to;
        this.on = def.on;
        this.child = def.child;
    }

    override enter(from: S | undefined) {
        this.def.enter?.(from);
    }

    override exit(to: S | undefined) {
        this.def.exit?.(to);
    }
}

/** A machine built from inline states. */
export class TestMachine<S extends string, E extends StateMachineEvent = never> extends StateMachine<S, E> {
    constructor(props: { id: string; initial: NoInfer<S>; states: Record<S, Def<NoInfer<S>, E>> }) {
        const states = statesOf(Object.keys(props.states) as S[], (name) => new TestState(props.states[name]));
        super({ ...props, states });
    }
}
