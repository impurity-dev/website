/**
 * How much of the terminal's log is on show: folded away (only the prompt), peeking (the last
 * few lines of an answer in a thin strip, gone after a while), or open (the whole log, as tall
 * as what is in it, up to a share of the screen).
 *
 * One rule, everywhere: a short answer, or any error, peeks; a long one opens the log. The
 * visitor's own choice wins and holds: opened (the ` key, the header, `open`), it stays open
 * until they fold it; folded by them, answers only ever peek. Acting in the world (walking,
 * travelling, something to look at out there) clears a peek, and folds a log the visitor did
 * not open themselves.
 *
 * A machine; what the visitor chose is plain data beside it.
 */
import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';

export type LogView = 'folded' | 'peeking' | 'open';

export type LogInput =
    /** A command answered: how many lines it printed, and whether any was an error. */
    | { type: 'said'; lines: number; error: boolean }
    /** The visitor opened or folded it (the ` key, the header). */
    | { type: 'toggle' }
    /** The visitor folded it (Esc). */
    | { type: 'fold' }
    /** `open` or `close` was typed. */
    | { type: 'choose'; open: boolean }
    /** Something happened out in the world to look at. */
    | { type: 'acted' }
    /** The peek has been up long enough. */
    | { type: 'expire' }
    /** Something in the world needs the whole view for a moment (it dives at you). */
    | { type: 'aside' }
    /** ...and is over: the log is as it was. */
    | { type: 'back' };

/**
 * The most lines a peek holds, and how long it stays: long enough to read what it says (a
 * while, and more for each line), an error a little longer.
 */
export const PEEK = { lines: 3, base: 4, perLine: 1.5, error: 2 } as const;

/** How long a peek of `lines` lines stays, in seconds. */
export const peekFor = (lines: number, error: boolean) => PEEK.base + PEEK.perLine * Math.min(lines, PEEK.lines) + (error ? PEEK.error : 0);

type LogProps = { viewer: LogViewer };

type LogFoldedStateProps = LogProps;

class LogFoldedState extends State<LogView, LogInput> {
    readonly to = ['peeking', 'open'] as const;
    override on: Handlers<LogView, LogInput>;

    constructor(props: LogFoldedStateProps) {
        super();
        const { viewer } = props;
        this.on = {
            said: ({ lines, error }) => viewer.answered(lines, error),
            toggle: () => viewer.open(),
            choose: ({ open: wanted }) => (wanted ? viewer.open() : void viewer.fold()),
            back: () => {
                const was = viewer.before;
                viewer.before = undefined;
                return was && was !== 'folded' ? was : undefined;
            }
        };
    }
}

type LogPeekingStateProps = LogProps;

class LogPeekingState extends State<LogView, LogInput> {
    // a new answer while peeking starts the peek again
    readonly to = ['folded', 'open', 'peeking'] as const;
    override on: Handlers<LogView, LogInput>;

    constructor(props: LogPeekingStateProps) {
        super();
        const { viewer } = props;
        this.on = {
            said: ({ lines, error }) => viewer.answered(lines, error),
            toggle: () => viewer.open(),
            fold: () => viewer.fold(),
            choose: ({ open: wanted }) => viewer.choose(wanted),
            acted: () => 'folded',
            expire: () => 'folded',
            aside: () => viewer.aside('peeking')
        };
    }
}

type LogOpenStateProps = LogProps;

class LogOpenState extends State<LogView, LogInput> {
    readonly to = ['folded'] as const;
    override on: Handlers<LogView, LogInput>;

    constructor(props: LogOpenStateProps) {
        super();
        const { viewer } = props;
        this.on = {
            // open is open: the answer is read there
            said: () => undefined,
            toggle: () => viewer.fold(),
            fold: () => viewer.fold(),
            choose: ({ open: wanted }) => (wanted ? void viewer.open() : viewer.fold()),
            // a log the visitor did not open gets out of the world's way
            acted: () => (viewer.chosen === 'open' ? undefined : 'folded'),
            aside: () => viewer.aside('open')
        };
    }
}

type LogMachineProps = LogProps;

/** How much of the log is on show. */
class LogMachine extends StateMachine<LogView, LogInput> {
    constructor(props: LogMachineProps) {
        super({ id: 'log', initial: 'folded', states: { folded: new LogFoldedState(props), peeking: new LogPeekingState(props), open: new LogOpenState(props) } });
    }
}

/** The log's machine, and what the visitor chose beside it. */
export class LogViewer {
    /** What the visitor chose, if anything: it holds until they choose otherwise. */
    chosen: 'open' | 'closed' | undefined;
    /** How long the current peek stays. */
    private staying = peekFor(1, false);
    /** What it was before being put aside. */
    before: LogView | undefined;

    readonly machine = new LogMachine({ viewer: this });

    get view(): LogView {
        return this.machine.running ? this.machine.state : 'folded';
    }

    /** How long the peek now on show stays, in seconds. */
    get stay() {
        return this.staying;
    }

    start = () => {
        this.chosen = undefined;
        this.before = undefined;
        this.machine.start();
    };

    send = (input: LogInput) => this.machine.send(input);

    /** Where an answer puts the log, from wherever it is. */
    answered = (lines: number, error: boolean): LogView | undefined => {
        if (!lines) return undefined;
        if (this.chosen === 'open') return 'open';
        if (lines > PEEK.lines && this.chosen !== 'closed') return 'open';
        this.staying = peekFor(lines, error);
        return 'peeking';
    };

    open = (): LogView => {
        this.chosen = 'open';
        return 'open';
    };

    fold = (): LogView => {
        this.chosen = 'closed';
        return 'folded';
    };

    choose = (wanted: boolean) => (wanted ? this.open() : this.fold());

    aside = (from: LogView) => {
        this.before = from;
        return 'folded' as const;
    };
}
