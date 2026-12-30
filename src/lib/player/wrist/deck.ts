/**
 * The wrist deck: whether it is held up and which page is on it, and its feed: what the terminal
 * has printed and what has been said over the channel, in the order it came. A machine
 * (`lowered`, `talk`, `menu`): it comes up only when asked. Knows nothing of the buses.
 */
import { writable } from 'svelte/store';
import { State, StateMachine } from '#lib/core/machine/state-machine';

export type WristPage = 'talk' | 'menu';
type WristState = 'lowered' | WristPage;

type Input = { type: 'look'; page: WristPage } | { type: 'away' };

/** A line said over the channel, by whom, in their colour. */
export type WristLine = {
    /** Which message of the channel it is, so one is kept once. */
    serial: number;
    who: string;
    name: string;
    text: string;
    /** The speaker's colour (a CSS colour). */
    tone: string;
};

/** What the terminal printed: the line typed, an answer, or an error; or a line of the system log (what the visor did). */
export type Printed = 'input' | 'out' | 'error' | 'system';

/** One line of the feed. */
export type FeedEntry = ({ kind: 'chat' } & WristLine) | { kind: Printed; text: string };

export type WristSnapshot = { state: WristState; feed: readonly FeedEntry[] };

/** How much of the feed is kept. */
export const KEPT = 40;

const look = ({ page }: { page: WristPage }) => page;

class WristLoweredState extends State<WristState, Input> {
    readonly to = ['talk', 'menu'] as const;
    override on = { look };
}

type WristRaisedStateProps = { to: readonly WristState[] };

/** Raised, on one of its pages. */
class WristRaisedState extends State<WristState, Input> {
    override on = { look, away: () => 'lowered' as const };

    constructor(private readonly props: WristRaisedStateProps) {
        super();
    }

    get to(): readonly WristState[] {
        return this.props.to;
    }
}

/** How the wrist deck is held: lowered, or raised to talk or to the menu. */
class WristMachine extends StateMachine<WristState, Input> {
    constructor() {
        super({
            id: 'wrist',
            initial: 'lowered',
            states: { lowered: new WristLoweredState(), talk: new WristRaisedState({ to: ['menu', 'lowered'] }), menu: new WristRaisedState({ to: ['talk', 'lowered'] }) }
        });
    }
}

export class WristDeck {
    readonly machine = new WristMachine();
    private feed: FeedEntry[] = [];
    private readonly store = writable<WristSnapshot>({ state: 'lowered', feed: [] });
    readonly subscribe = this.store.subscribe;

    constructor() {
        this.machine.start();
        this.machine.onChange(() => this.publish());
    }

    get state() {
        return this.machine.state;
    }

    get raised() {
        return !this.machine.is('lowered');
    }

    look = (page: WristPage = 'talk') => void this.machine.send({ type: 'look', page });

    away = () => void this.machine.send({ type: 'away' });

    /** A line said over the channel: kept once, however often it is told. */
    hear = (line: WristLine) => {
        const heard = this.feed.some((e) => e.kind === 'chat' && e.serial === line.serial && e.text === line.text);
        if (!heard) this.add({ kind: 'chat', ...line });
    };

    /** A line the terminal printed. */
    echo = (kind: Printed, text: string) => this.add({ kind, text });

    /** A new visit: down, and nothing in the feed. */
    reset = () => {
        this.away();
        this.feed = [];
        this.publish();
    };

    private add = (entry: FeedEntry) => {
        this.feed = [...this.feed, entry].slice(-KEPT);
        this.publish();
    };

    private publish = () => this.store.set({ state: this.machine.state, feed: this.feed });
}
