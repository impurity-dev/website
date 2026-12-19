/**
 * One thing to be loaded, as a machine: a font, the GPU's answer, the game's code, a set of packed
 * cubes. `LoadableMachine` moves `idle → running → ready | failed` and holds the value; a state that
 * waits on it is a `LoadableState` (`core/loadable-state.ts`), which hands the values to the next
 * state as params. Nothing else waits on its own.
 */
import { State, StateMachine } from '#lib/core/state-machine';

export type LoadPhase = 'idle' | 'running' | 'ready' | 'failed';
type LoadEvent = { type: 'begin' } | { type: 'done' } | { type: 'fail' };

export type LoadSnapshot<T> = { state: LoadPhase; value: T | undefined; error: unknown };

class LoadIdleState extends State<LoadPhase, LoadEvent> {
    readonly to = ['running'] as const;
    override readonly on = { begin: () => 'running' as const };
}
class LoadRunningState extends State<LoadPhase, LoadEvent> {
    readonly to = ['ready', 'failed'] as const;
    override readonly on = { done: () => 'ready' as const, fail: () => 'failed' as const };
}
class LoadReadyState extends State<LoadPhase, LoadEvent> {
    readonly to = [] as const;
}
class LoadFailedState extends State<LoadPhase, LoadEvent> {
    readonly to = [] as const;
}

export type LoadableProps<T> = { id: string; run: () => Promise<T> | T };

/** One piece of work as a machine, so it has a place on the state map. */
export class LoadableMachine<T> extends StateMachine<LoadPhase, LoadEvent> {
    private result: T | undefined;
    private failure: unknown;
    private promise: Promise<T> | undefined;

    constructor(private readonly work: LoadableProps<T>) {
        super({
            id: `load-${work.id}`,
            initial: 'idle',
            states: { idle: new LoadIdleState(), running: new LoadRunningState(), ready: new LoadReadyState(), failed: new LoadFailedState() }
        });
        this.start();
    }

    /** A loadable that is already loaded, for what is known at once (a test's stand-in). */
    static readonly loaded = <T>(id: string, value: T): LoadableMachine<T> => {
        const one = new LoadableMachine<T>({ id, run: () => value });
        one.result = value;
        one.promise = Promise.resolve(value);
        one.send({ type: 'begin' });
        one.send({ type: 'done' });
        return one;
    };

    get name() {
        return this.work.id;
    }
    get value() {
        return this.result;
    }
    get error() {
        return this.failure;
    }

    /** Start the work, once: every call hands back the same promise (a failed one stays failed). */
    load = (): Promise<T> => (this.promise ??= this.begin());

    /** Svelte store contract: runs now with where it is, and at every change. */
    subscribe = (run: (snapshot: LoadSnapshot<T>) => void) => {
        const tell = () => run({ state: this.state, value: this.result, error: this.failure });
        tell();
        return this.onChange(tell);
    };

    private begin = async (): Promise<T> => {
        this.send({ type: 'begin' });
        try {
            this.result = await this.work.run();
            this.send({ type: 'done' });
            return this.result;
        } catch (error) {
            this.failure = error;
            this.send({ type: 'fail' });
            throw error;
        }
    };
}

type ValueOf<L> = L extends LoadableMachine<infer T> ? T : never;
/** What a loading state hands on: each named loadable's value. */
export type Loaded<N extends Record<string, LoadableMachine<unknown>>> = { [K in keyof N]: ValueOf<N[K]> };
