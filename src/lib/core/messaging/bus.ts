import { describe } from '#lib/core/messaging/describe';
import { logger } from '#lib/core/runtime/logging';
import { UNKNOWN_SENDER, type MessageLog } from './message-log';
import { EventSender } from './sender';

export type TypedListener<T, K extends keyof T> = (payload: T[K]) => void;

export type EventBusProps = { log?: MessageLog };

/**
 * Announces facts to whoever cares to hear them. Instructions go on the `CommandBus`.
 *
 * Delivery is safe and in order: a listener that throws is logged and the others still hear it, and an
 * event emitted while another is being delivered waits its turn, so a listener never runs inside another's.
 */
export class EventBus<T extends Record<string, unknown>> {
    /** Each event's listeners, by handler, with who each says it is (for the log). */
    private readonly listeners: {
        [K in keyof T]?: Map<TypedListener<T, K>, string>;
    } = {};
    private delivering = false;
    private readonly waiting: (() => void)[] = [];

    constructor(private readonly props: EventBusProps = {}) {}

    /** This bus as one part of the app: its events are logged as sent by `sender`. */
    as = (sender: string) => new EventSender<T>({ bus: this, sender });

    /** Hear `event` until the returned function is called. `listener` is who hears it, shown in the log. */
    on = <K extends keyof T>(event: K, handler: TypedListener<T, K>, listener = UNKNOWN_SENDER) => {
        if (!this.listeners[event]) {
            this.listeners[event] = new Map();
        }
        this.listeners[event].set(handler, listener);
        return () => this.off(event, handler);
    };

    off = <K extends keyof T>(event: K, handler: TypedListener<T, K>) => {
        this.listeners[event]?.delete(handler);
    };

    emit = <K extends keyof T>(event: K, payload: T[K], sender = UNKNOWN_SENDER) => {
        const text = describe(payload);
        logger.info(`${sender} → event ${event.toString()} ${text}`);
        const log = this.props.log;
        const heardBy = [...(this.listeners[event]?.values() ?? [])];
        // sent now, so it is a child of whatever is being delivered now; delivered when its turn comes
        const span = log?.begin({ kind: 'event', name: event.toString(), sender, heardBy, payload: text });
        this.waiting.push(() => {
            if (!log || !span) return void this.deliver(event, payload);
            log.end(
                span,
                log.within(span, () => this.deliver(event, payload))
            );
        });
        if (this.delivering) return;
        this.delivering = true;
        try {
            for (let next = this.waiting.shift(); next; next = this.waiting.shift()) next();
        } finally {
            this.delivering = false;
        }
    };

    once = <K extends keyof T>(event: K, handler: TypedListener<T, K>, listener = UNKNOWN_SENDER) => {
        const wrapper = (payload: T[K]) => {
            handler(payload);
            this.off(event, wrapper);
        };
        this.on(event, wrapper, listener);
    };

    /** To each listener there was when it began, unless one has gone since; none can stop the rest. How it went. */
    private deliver = <K extends keyof T>(event: K, payload: T[K]): 'ok' | 'nobody' | 'failed' => {
        const heard = this.listeners[event];
        if (!heard?.size) return 'nobody';
        let failed = false;
        for (const handler of [...heard.keys()]) {
            if (!heard.has(handler)) continue;
            try {
                handler(payload);
            } catch (error) {
                failed = true;
                logger.error(`${heard.get(handler) ?? UNKNOWN_SENDER} failed hearing ${event.toString()}`, error);
            }
        }
        return failed ? 'failed' : 'ok';
    };
}
