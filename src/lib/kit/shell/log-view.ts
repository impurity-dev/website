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
import { Machine } from '$lib/core/machine';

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
export const peekFor = (lines: number, error: boolean) =>
	PEEK.base + PEEK.perLine * Math.min(lines, PEEK.lines) + (error ? PEEK.error : 0);

export const createLogView = () => {
	/** What the visitor chose, if anything: it holds until they choose otherwise. */
	let chosen: 'open' | 'closed' | undefined;
	/** How long the current peek stays. */
	let stay = peekFor(1, false);
	/** What it was before being put aside. */
	let before: LogView | undefined;

	/** Where an answer puts the log, from wherever it is. */
	const answered = (lines: number, error: boolean): LogView | undefined => {
		if (!lines) return undefined;
		if (chosen === 'open') return 'open';
		if (lines > PEEK.lines && chosen !== 'closed') return 'open';
		stay = peekFor(lines, error);
		return 'peeking';
	};
	const open = (): LogView => {
		chosen = 'open';
		return 'open';
	};
	const fold = (): LogView => {
		chosen = 'closed';
		return 'folded';
	};
	const choose = (wanted: boolean) => (wanted ? open() : fold());
	const aside = (from: LogView) => {
		before = from;
		return 'folded' as const;
	};

	const machine = new Machine<LogView, LogInput>({
		id: 'log',
		initial: 'folded',
		states: {
			folded: {
				to: ['peeking', 'open'],
				on: {
					said: ({ lines, error }) => answered(lines, error),
					toggle: open,
					choose: ({ open: wanted }) => (wanted ? open() : void fold()),
					back: () => {
						const was = before;
						before = undefined;
						return was && was !== 'folded' ? was : undefined;
					}
				}
			},
			peeking: {
				// a new answer while peeking starts the peek again
				to: ['folded', 'open', 'peeking'],
				on: {
					said: ({ lines, error }) => answered(lines, error),
					toggle: open,
					fold,
					choose: ({ open: wanted }) => choose(wanted),
					acted: () => 'folded',
					expire: () => 'folded',
					aside: () => aside('peeking')
				}
			},
			open: {
				to: ['folded'],
				on: {
					// open is open: the answer is read there
					said: () => undefined,
					toggle: fold,
					fold,
					choose: ({ open: wanted }) => (wanted ? void open() : fold()),
					// a log the visitor did not open gets out of the world's way
					acted: () => (chosen === 'open' ? undefined : 'folded'),
					aside: () => aside('open')
				}
			}
		}
	});

	return {
		machine,
		get view(): LogView {
			return machine.running ? machine.state : 'folded';
		},
		/** How long the peek now on show stays, in seconds. */
		get stay() {
			return stay;
		},
		start: () => {
			chosen = undefined;
			before = undefined;
			machine.start();
		},
		send: (input: LogInput) => machine.send(input)
	};
};
export type LogViewer = ReturnType<typeof createLogView>;
