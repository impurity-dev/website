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

export type MachineEvent = { type: string };

/**
 * What a state can hold inside it. A `Machine` is one; so is anything shaped like it. A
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
};

export type Handlers<S extends string, E extends MachineEvent> = {
	[K in E['type']]?: (event: Extract<E, { type: K }>) => S | void;
};

export type StateDef<S extends string, E extends MachineEvent> = {
	/** The states this one may move to. List itself to allow leaving and re-entering. */
	to: readonly S[];
	/** `from` is undefined when the machine is starting. */
	enter?: (from: S | undefined) => void;
	/** `to` is undefined when the machine is stopping. */
	exit?: (to: S | undefined) => void;
	/** Return a state to move there; return nothing to stay. */
	on?: Handlers<S, E>;
	child?: Part;
};

export type Change<S extends string> = { machine: string; from: S; to: S };

export type MachineSpec<S extends string, E extends MachineEvent> = {
	id: string;
	initial: NoInfer<S>;
	states: Record<S, StateDef<NoInfer<S>, E>>;
};

export class InvalidTransition extends Error {}

export class Machine<S extends string, E extends MachineEvent = never> implements Part {
	readonly id: string;
	private readonly initial: S;
	private readonly states: Record<S, StateDef<S, E>>;
	private readonly listeners = new Set<(change: Change<S>) => void>();
	private current: S;
	private started = false;
	private busy = false;
	private queue: (() => void)[] = [];

	constructor({ id, initial, states }: MachineSpec<S, E>) {
		this.id = id;
		this.initial = initial;
		this.states = states;
		this.current = initial;
		for (const name of [
			initial,
			...Object.values<StateDef<S, E>>(states).flatMap((s) => s.to)
		]) {
			if (!Object.hasOwn(states, name))
				throw new InvalidTransition(`${id}: no such state: ${name}`);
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
	graph = (): Record<S, readonly S[]> =>
		Object.fromEntries(
			Object.entries<StateDef<S, E>>(this.states).map(([name, def]) => [name, def.to])
		) as Record<S, readonly S[]>;

	/** This machine's state, followed by that of whatever is running inside it. */
	path = (): string[] =>
		this.started
			? [`${this.id}:${this.current}`, ...(this.states[this.current].child?.path?.() ?? [])]
			: [];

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
	startAt = (state: S) =>
		this.run(() => {
			if (this.started) return;
			if (!Object.hasOwn(this.states, state))
				throw new InvalidTransition(`${this.id}: no such state: ${state}`);
			this.started = true;
			this.current = state;
			this.arrive(undefined);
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
			this.current = this.initial;
			this.listeners.forEach((listener) =>
				listener({ machine: this.id, from, to: this.initial })
			);
		});

	/** Move now, or once the work in hand is done. Throws if the move is not allowed. */
	go = (to: S) => this.run(() => this.move(to));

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
		const child = this.states[this.current].child;
		if ((child?.offer as ((event: E) => boolean) | undefined)?.call(child, event)) return true;
		const handlers = this.states[this.current].on as
			Record<string, ((event: E) => S | void) | undefined> | undefined;
		const handler =
			handlers && Object.hasOwn(handlers, event.type) ? handlers[event.type] : undefined;
		if (!handler) return false;
		const next = handler(event);
		if (next !== undefined) this.move(next);
		return true;
	};

	private move = (to: S) => {
		if (!this.started)
			throw new InvalidTransition(`${this.id}: not running, cannot go to ${to}`);
		const from = this.current;
		if (!this.states[from].to.includes(to)) {
			throw new InvalidTransition(`${this.id}: invalid transition: ${from} -> ${to}`);
		}
		this.leave(to);
		this.current = to;
		this.arrive(from);
		this.listeners.forEach((listener) => listener({ machine: this.id, from, to }));
	};

	/** Outside in: the state is set up, then what lives inside it. */
	private arrive = (from: S | undefined) => {
		const def = this.states[this.current];
		def.enter?.(from);
		def.child?.start?.();
	};

	/** Inside out. */
	private leave = (to: S | undefined) => {
		const def = this.states[this.current];
		def.child?.stop?.();
		def.exit?.(to);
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
