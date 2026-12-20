/**
 * The base state machine every machine in the experience is built on.
 *
 * - Each state lists the states it may move to; any other move is an error.
 * - A state may hold a child, usually another machine. Entering the state starts it,
 *   leaving stops it, and events are offered to it first (innermost handles first).
 * - Run to completion: a move or event raised while one is being handled (by a hook, a
 *   listener or a child) waits until that one has finished, so nothing ever sees a
 *   half-made move. Because it arrives late, a handler should check the world as it is
 *   rather than trust that what the event announced is still so.
 *
 * Synchronous and without timers: time arrives as an event.
 */

export type StateMachineEvent = { type: string };

/**
 * What a state can hold inside it. A `StateMachine` is one; so is anything shaped like it. A
 * child ignores events it has no word for, so it is offered any event its parent
 * receives.
 */
export type Part = {
    start?(): void;
    stop?(): void;
    /**
     * Offered an event the parent has received. True if dealt with, so the parent must not
     * handle it too. A child in the middle of a move of its own (it may be what is reporting
     * to the parent) refuses, and the parent handles the event itself.
     */
    offer?(event: never): boolean;
    /** Where this part is, outermost first. */
    path?(): string[];
    /** Told by the parent that starts it which of its states holds it: where its path begins. */
    adopt?(parent: Parent): void;
};

/** The state of a machine that holds a part: enough to name every state of that part. */
export type Parent = {
    readonly id: string;
    readonly state: string;
    statePath(state: string): string;
};

/** One step of a path: a machine and the state it is in. */
export type PathStep = { machine: string; state: string };

/** The path as one key, `app:world:stages:opening`: a machine id, then its state, then the next. */
export const pathOf = (steps: readonly string[]) => steps.join(':');

/** The key's steps again. Throws when a machine has no state after it. */
export const parsePath = (path: string): PathStep[] => {
    const words = path.split(':');
    if (words.length % 2 || words.some((word) => !word)) throw new Error(`not a state path (machine:state pairs): ${path}`);
    return Array.from({ length: words.length / 2 }, (_, i) => ({
        machine: words[2 * i],
        state: words[2 * i + 1]
    }));
};

/** What each state of a machine is entered with: `void` for a state that takes nothing. */
export type ParamMap<S extends string> = { [K in S]: unknown };

/** A machine whose states take no params: what every machine is unless it says more. */
export type NoParams<S extends string> = { [K in S]: void };

/** A move that carries params for the state it goes to (`moveTo`): what a handler returns instead of a bare name. */
export type Move<S extends string> = { readonly to: S; readonly params?: unknown };

/** Move to `to`, handing it `params` (merged over whatever the state left gives, see `State.exit`). */
export const moveTo = <S extends string>(to: S, params?: unknown): Move<S> => ({ to, params });

/** What a move to `T` may be given: nothing for a state that takes nothing, else part of what it takes. */
export type Passed<V> = [V] extends [void] ? [] : [params?: Partial<V>];

/** What a state may hand on when it leaves for one of `N`: part of what that one takes. */
export type Handoff<P extends ParamMap<string>, N extends string> = N extends N ? Partial<P[N]> : never;

export type Handlers<S extends string, E extends StateMachineEvent> = {
    [K in E['type']]?: (event: Extract<E, { type: K }>) => S | Move<S> | void;
};

/** What a state is told of the machine that runs it. */
export type Host<S extends string, E extends StateMachineEvent, P extends ParamMap<S>> = Pick<StateMachine<S, E, P>, 'go' | 'send' | 'is' | 'state'>;

/**
 * One state of a machine, as a class (`XState`, named for its machine and place: `BootState`). It
 * says where it may go (`to`), what it does when entered and left (`enter`, `exit`) and what it does
 * with an event (`on`). A move carries params: what `exit` returns is handed to the next state's
 * `enter`, with anything the move itself was given on top. `P` is the machine's map of what each state
 * takes; `K` this state's own name; `Next` the names whose params its `exit` may fill (a subset of `to`).
 */
export abstract class State<S extends string, E extends StateMachineEvent = never, P extends ParamMap<S> = NoParams<S>, K extends S = S, Next extends S = S> {
    /** The states this one may move to. List itself to allow leaving and re-entering. */
    abstract readonly to: readonly S[];
    /** Return a state (or `moveTo(state, params)`) to move there; return nothing to stay. */
    on?: Handlers<S, E>;
    readonly child?: Part;
    private machine: Host<S, E, P> | undefined;

    /** The machine that runs it tells it so, once, when it is built. */
    attach = (host: Host<S, E, P>) => {
        this.machine = host;
    };

    /** The machine this state is in: for a state that moves on by itself (a loading one). */
    protected get host(): Host<S, E, P> {
        if (!this.machine) throw new InvalidTransition('state used before it was put in a machine');
        return this.machine;
    }

    /** `from` is undefined when the machine is starting; `params` are what the move brought. */
    enter(from: S | undefined, params: P[K]): void {
        void from;
        void params;
    }

    /** `to` is undefined when the machine is stopping. What is returned goes to the next state. */
    exit(to: S | undefined): Handoff<P, Next> | void {
        void to;
    }
}

/** One state for each name, made by `make`: for a machine whose states differ only by which place they stand in. */
export const statesOf = <S extends string, T>(names: readonly S[], make: (name: S) => T): Record<S, T> =>
    Object.fromEntries(names.map((name) => [name, make(name)])) as Record<S, T>;

export type Change<S extends string> = { machine: string; from: S; to: S };

type StateMachineSpec<S extends string, E extends StateMachineEvent, P extends ParamMap<S>> = {
    id: string;
    initial: NoInfer<S>;
    /** Every state is a `State` class (`XState`). */
    states: Record<S, State<S, E, P>>;
};

export class InvalidTransition extends Error {}

/** What the next state is entered with: what the left one handed on, with the move's own params over it. */
const handedOn = (left: unknown, given: unknown): unknown => {
    const plain = (value: unknown): value is object => typeof value === 'object' && value !== null && !Array.isArray(value);
    if (plain(left) && plain(given)) return { ...left, ...given };
    return given ?? left;
};

/** Every machine that is running, so the admin map can read where each one is. */
const active = new Set<RunningMachine>();

/** What the admin map needs of a running machine, whatever its states are (method syntax: `force` is checked loosely on its state). */
export type RunningMachine = { readonly id: string; readonly state: string; force(to: string): void };

/** The machines running now. */
export const runningMachines = (): readonly RunningMachine[] => [...active];

export type StateMachineProps<S extends string, E extends StateMachineEvent = never, P extends ParamMap<S> = NoParams<S>> = StateMachineSpec<S, E, P>;

export class StateMachine<S extends string, E extends StateMachineEvent = never, P extends ParamMap<S> = NoParams<S>> implements Part {
    readonly id: string;
    private readonly initial: S;
    private readonly states: Record<S, State<S, E, P>>;
    private readonly listeners = new Set<(change: Change<S>) => void>();
    private current: S;
    private started = false;
    private busy = false;
    private queue: (() => void)[] = [];

    constructor(props: StateMachineProps<S, E, P>) {
        const { id, initial, states } = props;
        this.id = id;
        this.initial = initial;
        this.states = states;
        this.current = initial;
        for (const state of Object.values<State<S, E, P>>(this.states)) state.attach(this);
        for (const name of [initial, ...Object.values<State<S, E, P>>(this.states).flatMap((s) => s.to)]) {
            if (!Object.hasOwn(this.states, name)) throw new InvalidTransition(`${id}: no such state: ${name}`);
        }
    }

    /** The current state; the initial one while stopped. */
    get state() {
        return this.current;
    }

    get running() {
        return this.started;
    }

    is = (...states: readonly S[]) => states.includes(this.current);

    can = (to: S) => this.started && this.states[this.current].to.includes(to);

    /** The allowed moves, for tests that check what can be reached from where. */
    graph = (): Record<S, readonly S[]> => Object.fromEntries(Object.entries<State<S, E, P>>(this.states).map(([name, state]) => [name, state.to])) as Record<S, readonly S[]>;

    /** This machine's state, followed by that of whatever is running inside it. */
    path = (): string[] => (this.started ? [`${this.id}:${this.current}`, ...(this.states[this.current].child?.path?.() ?? [])] : []);

    private parent: Parent | undefined;

    adopt = (parent: Parent) => {
        this.parent = parent;
    };

    /** The path of one of this machine's states, from the root: `app:world:stages:opening`. */
    statePath = (state: string): string => {
        if (!Object.hasOwn(this.states, state)) throw new InvalidTransition(`${this.id}: no such state: ${state}`);
        const own = `${this.id}:${state}`;
        return this.parent ? `${this.parent.statePath(this.parent.state)}:${own}` : own;
    };

    /** The path of the current state. */
    get here(): string {
        return this.statePath(this.current);
    }

    /** Who holds this machine and in which state: handed to a child as it starts. */
    private asParent = (): Parent => ({
        id: this.id,
        state: this.current,
        statePath: this.statePath
    });

    onChange = (listener: (change: Change<S>) => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    start = () => this.startAt(this.initial);

    /**
     * Start in a named state rather than the first: what it holds is set up as usual, but no
     * move is made, so listeners hear nothing. Like `start`, nothing happens if running.
     */
    startAt = <T extends S>(state: T, ...passed: Passed<P[T]>) =>
        this.run(() => {
            if (this.started) return;
            if (!Object.hasOwn(this.states, state)) throw new InvalidTransition(`${this.id}: no such state: ${state}`);
            this.started = true;
            active.add(this);
            this.current = state;
            this.arrive(undefined, passed[0]);
        });

    /**
     * Leave the current state (stopping its child) and rest at the initial one. That counts
     * as a change, so whoever watches hears of it.
     */
    stop = () =>
        this.run(() => {
            if (!this.started) return;
            const from = this.current;
            this.leave(undefined);
            this.started = false;
            active.delete(this);
            this.current = this.initial;
            this.listeners.forEach((listener) => listener({ machine: this.id, from, to: this.initial }));
        });

    /**
     * Move to `to` whatever the allowed moves say: only the admin map, to stand where the reader
     * points. Leaving and entering are done as usual, so what a state holds is started and stopped.
     */
    force = (to: S) =>
        this.run(() => {
            if (!this.started) throw new InvalidTransition(`${this.id}: not running, cannot force ${to}`);
            if (!Object.hasOwn(this.states, to)) throw new InvalidTransition(`${this.id}: no such state: ${to}`);
            const from = this.current;
            this.leave(to);
            this.current = to;
            this.arrive(from);
            this.listeners.forEach((listener) => listener({ machine: this.id, from, to }));
        });

    /** Move now, or once the work in hand is done. Throws if the move is not allowed. */
    go = <T extends S>(to: T, ...passed: Passed<P[T]>) => this.run(() => this.move(to, passed[0]));

    /**
     * Offer an event to the innermost machine first. True if something dealt with it, or
     * if it has to wait for the work in hand.
     */
    send = (event: E): boolean => {
        if (this.busy) {
            this.queue.push(() => this.deliver(event));
            return true;
        }
        let handled = false;
        this.run(() => (handled = this.deliver(event)));
        return handled;
    };

    /** Offered by a parent: dealt with now, or not at all if a move is under way. */
    offer = (event: E): boolean => {
        if (!this.started || this.busy) return false;
        let handled = false;
        this.run(() => (handled = this.deliver(event)));
        return handled;
    };

    private deliver = (event: E): boolean => {
        if (!this.started) return false;
        const { child } = this.states[this.current];
        if ((child?.offer as ((event: E) => boolean) | undefined)?.call(child, event)) return true;
        const handlers = this.states[this.current].on as Record<string, ((event: E) => S | Move<S> | void) | undefined> | undefined;
        const handler = handlers && Object.hasOwn(handlers, event.type) ? handlers[event.type] : undefined;
        if (!handler) return false;
        const next = handler(event);
        if (typeof next === 'string') this.move(next);
        else if (typeof next === 'object') this.move(next.to, next.params);
        return true;
    };

    private move = (to: S, params?: unknown) => {
        if (!this.started) throw new InvalidTransition(`${this.id}: not running, cannot go to ${to}`);
        const from = this.current;
        if (!this.states[from].to.includes(to)) {
            throw new InvalidTransition(`${this.id}: invalid transition: ${from} -> ${to}`);
        }
        const left = this.leave(to);
        this.current = to;
        this.arrive(from, handedOn(left, params));
        this.listeners.forEach((listener) => listener({ machine: this.id, from, to }));
    };

    /** Outside in: the state is set up, then what lives inside it. */
    private arrive = (from: S | undefined, params?: unknown) => {
        const def = this.states[this.current];
        def.enter(from, params as P[S]);
        def.child?.adopt?.(this.asParent());
        def.child?.start?.();
    };

    /** Inside out. What the state hands on is returned. */
    private leave = (to: S | undefined): unknown => {
        const def = this.states[this.current];
        def.child?.stop?.();
        return def.exit(to);
    };

    private run = (work: () => void) => {
        if (this.busy) {
            this.queue.push(work);
            return;
        }
        this.busy = true;
        try {
            work();
            while (this.queue.length) this.queue.shift()!();
        } finally {
            // after a failure, what was waiting no longer makes sense
            this.queue = [];
            this.busy = false;
        }
    };
}
