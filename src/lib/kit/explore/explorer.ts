/**
 * Someone exploring a place: a machine with a state per spot (walking is a move between them),
 * what they have done there and the place's own state (plain data). It is a child of whatever beat holds the place:
 * offered a typed line, it takes it only if the line is a word of the place's, and tells its
 * owner what happened (`report`). Lines it has no use for are left to the beat.
 */
import { State, StateMachine, statesOf, type Handlers, type Part } from '#lib/core/machine/state-machine';
import { facing, freshVisit, respond, type PlaceDef, type Response, type Visit } from './explore-place';
import { token } from '#lib/core/lifecycle/scope';

/** What every place explored answers to. */
const EXPLORER_WORDS = ['help', 'pwd', 'ls', 'cd', 'go', 'cat', 'look'] as const;

type Walk<S extends string> = { type: 'walk'; to: S };

/** The events an explorer is offered: a typed line (anything else is not its business). */
export type Typed = { type: 'input'; line: string };

export type ExplorerProps<S extends string, R = undefined> = {
    def: PlaceDef<S, R>;
    /** Told what each line it took did, once its walk (if any) is made. */
    report: (response: Response<S, R>) => void;
};

/** Makes explorers for whatever needs a place to walk: injected, so a test can hand in its own. */
export type ExplorerFactory = <S extends string, R = undefined>(props: ExplorerProps<S, R>) => Explorer<S, R>;

export const EXPLORERS = token<ExplorerFactory>('explorers');

export const createExplorer: ExplorerFactory = (props) => new Explorer(props);

type ExplorerSpotStateProps<S extends string> = { spot: S; spots: readonly S[] };

/** Standing at one spot of a place: it may walk to any other. */
class ExplorerSpotState<S extends string> extends State<S, Walk<S>> {
    readonly to: readonly S[];
    override on: Handlers<S, Walk<S>>;

    constructor(props: ExplorerSpotStateProps<S>) {
        super();
        const { spot, spots } = props;
        this.to = spots.filter((other) => other !== spot);
        this.on = { walk: ({ to }) => (to === spot ? undefined : to) };
    }
}

type ExplorerMachineProps<S extends string> = { id: string; start: S; spots: readonly S[] };

/** Where in a place the visitor stands. */
class ExplorerMachine<S extends string> extends StateMachine<S, Walk<S>> {
    constructor(props: ExplorerMachineProps<S>) {
        const { id, start, spots } = props;
        super({ id, initial: start, states: statesOf(spots, (spot) => new ExplorerSpotState({ spot, spots })) });
    }
}

export class Explorer<S extends string, R = undefined> implements Part {
    readonly machine: ExplorerMachine<S>;
    private visit: Visit<S> = freshVisit();
    private own: R;

    readonly def: PlaceDef<S, R>;
    private readonly report: (response: Response<S, R>) => void;

    constructor(props: ExplorerProps<S, R>) {
        const { def, report } = props;
        this.def = def;
        this.report = report;
        this.own = def.initial as R;
        this.machine = new ExplorerMachine({ id: def.id, start: def.start, spots: def.spots });
    }

    /** Where you stand (the start, while not exploring). */
    get spot(): S {
        return this.machine.running ? this.machine.state : this.def.start;
    }

    get done(): Visit<S> {
        return this.visit;
    }

    /** The place's own state now. */
    get state(): R {
        return this.own;
    }

    /** Change the place's state from outside it (a ticket given for a lesson, say). */
    adjust = (change: (state: R) => R) => {
        this.own = change(this.own);
    };

    /** Stand at a spot without having walked there (the admin map). */
    put = (spot: S) => void this.machine.send({ type: 'walk', to: spot });

    /**
     * The words the place answers to now: its own (`acts`, the way out) and the explorer's (`ls`,
     * `cd`, `cat`, `look`, `pwd`, `help`). What the terminal may offer while it is explored.
     */
    words = (): string[] => [...new Set([...EXPLORER_WORDS, ...Object.keys(this.def.acts ?? {}), ...(this.def.quit?.words ?? [])])];

    /** A line worth trying next. */
    suggest = () => this.def.suggest?.(this.visit, this.spot, this.own);

    /** What a half-typed line is about, for the head to turn to. */
    facing = (line: string) => facing(this.def, line);

    start = () => {
        this.visit = freshVisit();
        this.own = this.def.initial as R;
        this.machine.start();
    };

    stop = () => this.machine.stop();

    path = () => this.machine.path();

    /** A line offered by the beat: taken if it is a word of the place's. */
    offer = (event: Typed | { type: string }): boolean => {
        if (!this.machine.running || event.type !== 'input') return false;
        const response = respond(this.def, this.spot, this.visit, (event as Typed).line, this.own);
        if (!response) return false;
        this.visit = response.visit;
        this.own = response.state;
        if (response.walk) this.machine.send({ type: 'walk', to: response.walk });
        this.report(response);
        return true;
    };
}
