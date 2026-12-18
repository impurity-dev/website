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
import { StateMachine } from '#lib/core/state-machine';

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

/** The log's machine, and what the visitor chose beside it. */
export class LogViewer {
    /** What the visitor chose, if anything: it holds until they choose otherwise. */
    private chosen: 'open' | 'closed' | undefined;
    /** How long the current peek stays. */
    private staying = peekFor(1, false);
    /** What it was before being put aside. */
    private before: LogView | undefined;

    readonly machine = new StateMachine<LogView, LogInput>({
        id: 'log',
        initial: 'folded',
        states: {
            folded: {
                to: ['peeking', 'open'],
                on: {
                    said: ({ lines, error }) => this.answered(lines, error),
                    toggle: () => this.open(),
                    choose: ({ open: wanted }) => (wanted ? this.open() : void this.fold()),
                    back: () => {
                        const was = this.before;
                        this.before = undefined;
                        return was && was !== 'folded' ? was : undefined;
                    }
                }
            },
            peeking: {
                // a new answer while peeking starts the peek again
                to: ['folded', 'open', 'peeking'],
                on: {
                    said: ({ lines, error }) => this.answered(lines, error),
                    toggle: () => this.open(),
                    fold: () => this.fold(),
                    choose: ({ open: wanted }) => this.choose(wanted),
                    acted: () => 'folded',
                    expire: () => 'folded',
                    aside: () => this.aside('peeking')
                }
            },
            open: {
                to: ['folded'],
                on: {
                    // open is open: the answer is read there
                    said: () => undefined,
                    toggle: () => this.fold(),
                    fold: () => this.fold(),
                    choose: ({ open: wanted }) => (wanted ? void this.open() : this.fold()),
                    // a log the visitor did not open gets out of the world's way
                    acted: () => (this.chosen === 'open' ? undefined : 'folded'),
                    aside: () => this.aside('open')
                }
            }
        }
    });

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
    private answered = (lines: number, error: boolean): LogView | undefined => {
        if (!lines) return undefined;
        if (this.chosen === 'open') return 'open';
        if (lines > PEEK.lines && this.chosen !== 'closed') return 'open';
        this.staying = peekFor(lines, error);
        return 'peeking';
    };

    private open = (): LogView => {
        this.chosen = 'open';
        return 'open';
    };

    private fold = (): LogView => {
        this.chosen = 'closed';
        return 'folded';
    };

    private choose = (wanted: boolean) => (wanted ? this.open() : this.fold());

    private aside = (from: LogView) => {
        this.before = from;
        return 'folded' as const;
    };
}
