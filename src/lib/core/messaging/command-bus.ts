import { describe } from '#lib/core/messaging/describe';
import { logger } from '#lib/core/runtime/logging';
import { UNKNOWN_SENDER, type MessageLog } from './message-log';
import { CommandSender } from './sender';

/** What a command answers with, by command. A command with none just says yes or no. */
export type Replies<T> = { [K in keyof T]?: unknown };

/** Does the work. Returning false refuses; anything else is the answer. */
export type CommandHandler<P, R = void> = (payload: P) => R | boolean | void;

export type CommandBusProps = { log?: MessageLog };

/** Sends instructions to the one part that carries each of them out. */
export class CommandBus<T extends Record<string, unknown>, R extends Replies<T> = Record<never, never>> {
    private readonly handlers = new Map<keyof T, { handler: CommandHandler<never, unknown>; owner: string }>();

    constructor(private readonly props: CommandBusProps = {}) {}

    /** This bus as one part of the app: its messages are logged as sent by `sender`. */
    as = (sender: string) => new CommandSender<T, R>({ bus: this, sender });

    /** Take on a command. Throws if somebody else already has. Returns how to let go. */
    handle = <K extends keyof T>(command: K, handler: CommandHandler<T[K], K extends keyof R ? R[K] : void>, owner = UNKNOWN_SENDER) => {
        if (this.handlers.has(command)) {
            throw new Error(`${command.toString()} already has a handler`);
        }
        this.handlers.set(command, { handler: handler as CommandHandler<never, unknown>, owner });
        return () => {
            if (this.handlers.get(command)?.handler === handler) this.handlers.delete(command);
        };
    };

    /** False if nobody is there to do it, or whoever is refused. */
    dispatch = <K extends keyof T>(command: K, payload: T[K], sender = UNKNOWN_SENDER): boolean => this.run(command, payload, sender).accepted;

    /** The answer to a command that has one; undefined if it was refused or has none. */
    ask = <K extends keyof R>(command: K, payload: K extends keyof T ? T[K] : never, sender = UNKNOWN_SENDER) => {
        const { answer } = this.run(command as keyof T, payload as T[keyof T], sender);
        // a refusal, like a plain yes, is no answer
        return typeof answer !== 'boolean' ? (answer as R[K]) : undefined;
    };

    private run = (command: keyof T, payload: T[keyof T], sender: string) => {
        const taken = this.handlers.get(command) as { handler: CommandHandler<T[keyof T], unknown>; owner: string } | undefined;
        const log = this.props.log;
        const text = describe(payload);
        const span = log?.begin({ kind: 'command', name: command.toString(), sender, heardBy: taken ? [taken.owner] : [], payload: text });
        if (!taken) {
            logger.warn(`${sender} → no handler for ${command.toString()}`);
            if (log && span) log.end(span, 'nobody');
            return { accepted: false, answer: undefined };
        }
        logger.info(`${sender} → command ${command.toString()} ${text}`);
        let answer: unknown;
        try {
            // what the handler sends in turn is a child of this command
            answer = log && span ? log.within(span, () => taken.handler(payload)) : taken.handler(payload);
        } catch (error) {
            if (log && span) log.end(span, 'failed');
            throw error;
        }
        const accepted = answer !== false;
        if (log && span) log.end(span, accepted ? 'ok' : 'refused');
        return { accepted, answer };
    };
}
