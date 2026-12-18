/**
 * The rig's screen types: a command it runs for you goes in a key at a time at a typist's
 * pace, what the machine answers comes out quickly, ticking as it prints. Pure: lines in,
 * what shows and how many keys were struck out.
 */
import type { Line } from './intrusion';

/** Characters a second: a command typed for you, and the machine printing its answer. */
export const PACE = { typed: 24, printed: 150 } as const;
/** While printing, one tick for this many characters (a key per character when typing). */
const PRINTED_PER_TICK = 4;

export type Struck = { typed: number; printed: number };

type Pending = Line & { shown: number; instant: boolean };

export class Typewriter {
    private done: Line[] = [];
    private queue: Pending[] = [];
    private carry = 0;

    /** Lines to show; `instant` ones (typed by the visitor's own hand) appear whole. */
    push = (lines: readonly Line[], instant = false) => {
        for (const line of lines) this.queue.push({ ...line, shown: 0, instant });
    };

    get busy() {
        return this.queue.length > 0;
    }

    /** What is on the screen: whole lines, then the one being typed so far. */
    get lines(): Line[] {
        const head = this.queue[0];
        return head && head.shown > 0 ? [...this.done, { text: head.text.slice(0, head.shown), tone: head.tone }] : [...this.done];
    }

    /** Everything at once, without a sound (reduced motion, or a skip). */
    flush = () => {
        this.done.push(...this.queue.map(({ text, tone }) => ({ text, tone })));
        this.queue = [];
        this.carry = 0;
    };

    /** Time passes: how many keys were struck typing, and how many ticks of printing. */
    step = (dt: number): Struck => {
        const struck = { typed: 0, printed: 0 };
        let time = dt + this.carry;
        this.carry = 0;
        while (this.queue.length) {
            const head = this.queue[0];
            if (head.instant || !head.text.length) {
                this.done.push({ text: head.text, tone: head.tone });
                this.queue.shift();
                continue;
            }
            const typed = head.tone === 'typed';
            const each = 1 / (typed ? PACE.typed : PACE.printed);
            if (time < each) {
                this.carry = time;
                break;
            }
            time -= each;
            head.shown++;
            if (typed && head.text[head.shown - 1] !== ' ') struck.typed++;
            if (!typed && head.shown % PRINTED_PER_TICK === 1) struck.printed++;
            if (head.shown >= head.text.length) {
                this.done.push({ text: head.text, tone: head.tone });
                this.queue.shift();
            }
        }
        return struck;
    };
}
