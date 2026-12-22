import { describe } from '#lib/core/messaging/describe';
import { logger } from '#lib/core/runtime/logging';

export type TypedListener<T, K extends keyof T> = (payload: T[K]) => void;

/** Announces facts to whoever cares to hear them. Instructions go on the `CommandBus`. */
export class EventBus<T extends Record<string, unknown>> {
    private readonly listeners: {
        [K in keyof T]?: Set<TypedListener<T, K>>;
    } = {};

    on = <K extends keyof T>(event: K, handler: TypedListener<T, K>) => {
        if (!this.listeners[event]) {
            this.listeners[event] = new Set();
        }
        this.listeners[event].add(handler);
        return () => this.off(event, handler);
    };

    off = <K extends keyof T>(event: K, handler: TypedListener<T, K>) => {
        this.listeners[event]?.delete(handler);
    };

    emit = <K extends keyof T>(event: K, payload: T[K]) => {
        logger.info(`event ${event.toString()} ${describe(payload)}`);
        this.listeners[event]?.forEach((handler) => handler(payload));
    };

    once = <K extends keyof T>(event: K, handler: TypedListener<T, K>) => {
        const wrapper = (payload: T[K]) => {
            handler(payload);
            this.off(event, wrapper);
        };
        this.on(event, wrapper);
    };
}
