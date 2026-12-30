/** States written inline, for tests of the machine and of what is built on it. */
import { State, StateMachine, statesOf, type Handlers, type Part, type StateMachineEvent } from '#lib/core/machine/state-machine';

/** A state written inline, for a test: where it may go, what it does on the way in and out, what it holds. */
type Def<S extends string, E extends StateMachineEvent> = {
    to: readonly S[];
    enter?: (from: S | undefined) => void;
    exit?: (to: S | undefined) => void;
    on?: Handlers<S, E>;
    child?: Part;
};

type TestStateProps<S extends string, E extends StateMachineEvent> = { def: Def<S, E> };

class TestState<S extends string, E extends StateMachineEvent> extends State<S, E> {
    readonly to: readonly S[];
    override on?: Handlers<S, E>;
    override readonly child?: Part;

    constructor(private readonly props: TestStateProps<S, E>) {
        super();
        this.to = props.def.to;
        this.on = props.def.on;
        this.child = props.def.child;
    }

    override enter(from: S | undefined) {
        this.props.def.enter?.(from);
    }

    override exit(to: S | undefined) {
        this.props.def.exit?.(to);
    }
}

type TestMachineProps<S extends string, E extends StateMachineEvent = never> = { id: string; initial: NoInfer<S>; states: Record<S, Def<NoInfer<S>, E>> };

/** A machine built from inline states. */
export class TestMachine<S extends string, E extends StateMachineEvent = never> extends StateMachine<S, E> {
    constructor(props: TestMachineProps<S, E>) {
        const states = statesOf(Object.keys(props.states) as S[], (name) => new TestState({ def: props.states[name] }));
        super({ ...props, states });
    }
}
