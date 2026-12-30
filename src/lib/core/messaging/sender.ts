/**
 * A bus seen as one part: the same calls, but each message is logged as sent by that part. Handed to a part
 * where the game wires it (`messages.as('street')`); the part's own code does not change.
 */
import type { EventBus } from './bus';
import type { CommandBus, CommandHandler, Replies } from './command-bus';

type CommandSenderProps<T extends Record<string, unknown>, R extends Replies<T>> = { bus: CommandBus<T, R>; sender: string };

export class CommandSender<T extends Record<string, unknown>, R extends Replies<T> = Record<never, never>> {
    constructor(private readonly props: CommandSenderProps<T, R>) {}

    get sender() {
        return this.props.sender;
    }

    /** The same bus as another part of the app (a part gives each of its own parts a name). */
    as = (sender: string) => this.props.bus.as(sender);

    handle = <K extends keyof T>(command: K, handler: CommandHandler<T[K], K extends keyof R ? R[K] : void>, owner = this.props.sender) =>
        this.props.bus.handle(command, handler, owner);

    dispatch = <K extends keyof T>(command: K, payload: T[K]): boolean => this.props.bus.dispatch(command, payload, this.props.sender);

    ask = <K extends keyof R>(command: K, payload: K extends keyof T ? T[K] : never) => this.props.bus.ask(command, payload, this.props.sender);
}

type EventSenderProps<T extends Record<string, unknown>> = { bus: EventBus<T>; sender: string };

export class EventSender<T extends Record<string, unknown>> {
    constructor(private readonly props: EventSenderProps<T>) {}

    get sender() {
        return this.props.sender;
    }

    /** The same bus as another part of the app. */
    as = (sender: string) => this.props.bus.as(sender);

    on: EventBus<T>['on'] = (event, handler, listener = this.props.sender) => this.props.bus.on(event, handler, listener);
    off: EventBus<T>['off'] = (event, handler) => this.props.bus.off(event, handler);
    once: EventBus<T>['once'] = (event, handler, listener = this.props.sender) => this.props.bus.once(event, handler, listener);

    emit = <K extends keyof T>(event: K, payload: T[K]) => this.props.bus.emit(event, payload, this.props.sender);
}
