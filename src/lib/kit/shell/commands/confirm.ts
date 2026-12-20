/**
 * A question put to the visitor in the terminal, for things that take them somewhere else and
 * are not quickly undone. The next line they type answers it: `y` or `yes` goes ahead, `n` or
 * `no` does not, and anything else is not an answer, so the question is dropped and the line
 * is run as the command it is.
 */
import type { Terminal } from '#lib/kit/shell/session';

export type Answer = 'yes' | 'no' | 'other';

export class Confirm {
    private yes: (() => void) | undefined;

    get open() {
        return this.yes !== undefined;
    }

    ask = (terminal: Terminal, question: string, yes: () => void) => {
        this.yes = yes;
        terminal.print(`${question} [y/N]`);
    };

    /** Take the line as the answer: what it was, and (if yes) go ahead. Nothing if no question is open. */
    answer = (line: string): Answer | undefined => {
        const yes = this.yes;
        if (!yes) return undefined;
        this.yes = undefined;
        const word = line.trim().toLowerCase();
        if (word === 'y' || word === 'yes') {
            yes();
            return 'yes';
        }
        return word === 'n' || word === 'no' ? 'no' : 'other';
    };
}
