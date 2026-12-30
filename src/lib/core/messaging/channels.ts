/** The halves of the two buses that a part needs, typed to only what it knows of. */
import type { EventBus } from './bus';
import type { CommandBus, Replies } from './command-bus';

/** The payload of a command that needs none. */
export type None = Record<string, never>;

/** One part's view of a bus (`bus.as('street')`), never the bare bus: what a part is handed to talk over, so every message says who sent it. */
export type EventChannel<T extends Record<string, unknown>> = Pick<EventBus<T>, 'on' | 'off' | 'once' | 'emit' | 'as'> & { readonly sender: string };
export type CommandChannel<T extends Record<string, unknown>, R extends Replies<T> = Record<never, never>> = Pick<CommandBus<T, R>, 'handle' | 'dispatch' | 'ask' | 'as'> & {
    readonly sender: string;
};

/** Hear events. */
export type Listens<T extends Record<string, unknown>> = Pick<EventBus<T>, 'on'>;
/** Announce them. */
/** (Written as a method so a bus of more events, or a sender, fits where fewer are named.) */
export type Announces<T extends Record<string, unknown>> = { readonly sender: string; emit<K extends keyof T>(event: K, payload: T[K]): void };
/** Ask for things to be done, and for answers. */
export type Sends<T extends Record<string, unknown>, R extends Replies<T> = Record<never, never>> = Pick<CommandBus<T, R>, 'dispatch' | 'ask'> & { readonly sender: string };
/** Take on commands. */
export type Handles<T extends Record<string, unknown>, R extends Replies<T> = Record<never, never>> = Pick<CommandBus<T, R>, 'handle'>;
