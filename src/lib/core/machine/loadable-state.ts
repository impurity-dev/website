/**
 * A state that waits on loading things (`XLoadableState`), then moves on by itself and hands what it
 * loaded to the next state as that state's params. The screen of a loading state is its place on the
 * map; `patience` (time arrives as an event) moves it on with whatever is in so far.
 */
import type { LoadableMachine, Loaded } from './loadable';
import { moveTo, State, type Handlers, type Handoff, type ParamMap, type StateMachineEvent } from './state-machine';

/** The event a machine with a loading state must be able to take. */
export type LoadingEvent = { type: 'patience' };

type Loadables = Record<string, LoadableMachine<unknown>>;

/** `also`: the state's other moves; `E` must have `LoadingEvent` among its events. */
export type LoadableStateProps<S extends string, E extends StateMachineEvent> = { also?: Handlers<S, E> };

export abstract class LoadableState<S extends string, E extends StateMachineEvent, P extends ParamMap<S>, K extends S, Next extends S, N extends Loadables> extends State<
    S,
    E,
    P,
    K,
    Next
> {
    /** What it waits on, by name: the next state gets each value under its name. */
    abstract readonly loads: N;
    /** Never waited on: what a later state will want. Started once this state is over, so it never competes with what is waited on. */
    readonly warm: readonly LoadableMachine<unknown>[] = [];
    /** Where it goes once every one has settled (loaded or failed) or patience is out. */
    abstract readonly next: Next;

    /** `also`: the state's other moves; `E` must have `LoadingEvent` among its events. */
    constructor(props: LoadableStateProps<S, E> = {}) {
        super();
        this.on = { patience: () => moveTo(this.next, this.handOn(this.have())), ...props.also } as Handlers<S, E>;
    }

    private armed = false;
    private active = false;
    private release: (() => void)[] = [];

    /** What to hand on: the values that are in (all of them, unless patience ran out or a load failed). */
    protected handOn(have: Partial<Loaded<N>>): Handoff<P, Next> {
        return have as Handoff<P, Next>;
    }

    /** From here on loading is allowed: starts what it waits on (nothing is fetched before, so a server render fetches nothing). */
    arm = () => {
        this.armed = true;
        if (this.active) this.fetch();
    };

    override enter() {
        this.active = true;
        this.release = Object.values(this.loads).map((one) => one.onChange(this.check));
        if (this.armed) this.fetch();
        this.check();
    }

    override exit() {
        this.active = false;
        this.release.forEach((off) => off());
        this.release = [];
        if (this.armed) this.warmUp();
    }

    private fetch = () => Object.values(this.loads).forEach((one) => void one.load().catch(() => undefined));

    private warmUp = () => this.warm.forEach((one) => void one.load().catch(() => undefined));

    /** The values of what is ready. */
    private have = (): Partial<Loaded<N>> =>
        Object.fromEntries(
            Object.entries(this.loads)
                .filter(([, one]) => one.is('ready'))
                .map(([name, one]) => [name, one.value])
        ) as Partial<Loaded<N>>;

    private check = () => {
        if (!Object.values(this.loads).every((one) => one.is('ready', 'failed'))) return;
        const go = this.host.go as (to: S, params?: unknown) => void;
        go(this.next, this.handOn(this.have()));
    };
}
