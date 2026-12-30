/**
 * What was said on the buses, as traces: every message is a span with an id, the id of the message whose delivery
 * or handling sent it (its parent), the id of the message at the root of its chain (its trace), and how it ended.
 * A ring buffer both buses write to, so a dev can follow what a visitor's one input set off (`app/admin` lists it).
 * A message sent over a bare bus has no sender (`UNKNOWN_SENDER`).
 */
export const UNKNOWN_SENDER = '?';

/** How a message ended: still being delivered, done, a command its handler refused, nobody there to take it or hear it, or a listener or handler threw. */
export type SpanStatus = 'open' | 'ok' | 'refused' | 'nobody' | 'failed';

export type MessageRecord = {
    /** This message, among all of the page's. */
    id: number;
    /** The message at the root of the chain this one is part of: its own id when it was not sent from another's delivery. */
    trace: number;
    /** The message whose delivery or handling sent this one; none for a root (what a visitor did, the page). */
    parent?: number;
    /** How many messages deep in its trace: 0 for the root. */
    depth: number;
    /** Milliseconds since the page began. */
    at: number;
    /** Milliseconds from sent to done (an event waits its turn first). */
    took?: number;
    kind: 'command' | 'event';
    name: string;
    sender: string;
    /** Who took the command, or was listening to the event, as they said they were. */
    heardBy: string[];
    status: SpanStatus;
    payload: string;
    /** Only for a message the stack option names. */
    stack?: string;
};

/** What a message's own sends carry on: where in which trace it is. */
export type Span = Pick<MessageRecord, 'id' | 'trace' | 'depth'>;

export type MessageStart = Pick<MessageRecord, 'kind' | 'name' | 'sender' | 'payload'> & { heardBy?: string[] };

export type MessageLogProps = { size?: number };

export class MessageLog {
    /** Records whose name starts with this also keep the stack that sent them (dev only; empty is off). */
    stacks = '';
    private readonly size: number;
    /** Oldest first, and changed in place as messages end; `entries` is the copy read from outside. */
    private records: MessageRecord[] = [];
    private byId = new Map<number, MessageRecord>();
    private snapshot: readonly MessageRecord[] | undefined;
    private readonly watchers = new Set<() => void>();
    /** The messages being delivered or handled now, innermost last: what a new message is a child of. */
    private readonly active: Span[] = [];
    private next = 1;

    constructor(props: MessageLogProps = {}) {
        this.size = props.size ?? 200;
    }

    /** Newest first. */
    get entries(): readonly MessageRecord[] {
        // a copy of each, made when somebody looks, so sending a message costs nothing in proportion to the log's size
        return (this.snapshot ??= this.records.map((one) => ({ ...one })).reverse());
    }

    /** A message is sent: it gets its id, and its place under whichever message is being delivered now. */
    begin = (start: MessageStart): Span => {
        const id = this.next++;
        const parent = this.active.at(-1);
        const span = { id, trace: parent?.trace ?? id, depth: parent ? parent.depth + 1 : 0 };
        const stack = this.stacks && start.name.startsWith(this.stacks) ? new Error().stack : undefined;
        const record: MessageRecord = { ...span, parent: parent?.id, at: performance.now(), heardBy: start.heardBy ?? [], status: 'open', stack, ...start };
        this.records.push(record);
        this.byId.set(id, record);
        if (this.records.length > this.size) this.byId.delete(this.records.shift()!.id);
        this.changed();
        return span;
    };

    /** What `run` sends is a child of `span`. */
    within = <T>(span: Span, run: () => T): T => {
        this.active.push(span);
        try {
            return run();
        } finally {
            this.active.pop();
        }
    };

    /** The message is done, and how it ended. */
    end = (span: Span, status: Exclude<SpanStatus, 'open'>) => {
        const one = this.byId.get(span.id);
        if (!one) return;
        one.status = status;
        one.took = performance.now() - one.at;
        this.changed();
    };

    clear = () => {
        this.records = [];
        this.byId.clear();
        this.changed();
    };

    /** Runs at every change; returns how to stop. */
    watch = (run: () => void) => {
        this.watchers.add(run);
        return () => void this.watchers.delete(run);
    };

    private changed = () => {
        this.snapshot = undefined;
        this.watchers.forEach((run) => run());
    };
}
