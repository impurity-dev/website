import { describe } from '#lib/core/messaging/describe';
import { logger } from '#lib/core/runtime/logging';

/** What a command answers with, by command. A command with none just says yes or no. */
export type Replies<T> = { [K in keyof T]?: unknown };

/** Does the work. Returning false refuses; anything else is the answer. */
export type CommandHandler<P, R = void> = (payload: P) => R | boolean | void;

/** Sends instructions to the one part that carries each of them out. */
export class CommandBus<T extends Record<string, unknown>, R extends Replies<T> = Record<never, never>> {
    private readonly handlers = new Map<keyof T, CommandHandler<never, unknown>>();

    /** Take on a command. Throws if somebody else already has. Returns how to let go. */
    handle = <K extends keyof T>(command: K, handler: CommandHandler<T[K], K extends keyof R ? R[K] : void>) => {
        if (this.handlers.has(command)) {
            throw new Error(`${command.toString()} already has a handler`);
        }
        this.handlers.set(command, handler as CommandHandler<never, unknown>);
        return () => {
            if (this.handlers.get(command) === handler) this.handlers.delete(command);
        };
    };

    /** False if nobody is there to do it, or whoever is refused. */
    dispatch = <K extends keyof T>(command: K, payload: T[K]): boolean => this.run(command, payload).accepted;

    /** The answer to a command that has one; undefined if it was refused or has none. */
    ask = <K extends keyof R>(command: K, payload: K extends keyof T ? T[K] : never) => {
        const { answer } = this.run(command as keyof T, payload as T[keyof T]);
        // a refusal, like a plain yes, is no answer
        return typeof answer !== 'boolean' ? (answer as R[K]) : undefined;
    };

    private run = (command: keyof T, payload: T[keyof T]) => {
        const handler = this.handlers.get(command) as CommandHandler<T[keyof T], unknown> | undefined;
        if (!handler) {
            logger.warn(`no handler for ${command.toString()}`);
            return { accepted: false, answer: undefined };
        }
        logger.info(`command ${command.toString()} ${describe(payload)}`);
        const answer = handler(payload);
        return { accepted: answer !== false, answer };
    };
}
