/** The halves of the two buses that a part needs, typed to only what it knows of. */
import type { EventBus } from './bus';
import type { CommandBus, Replies } from './command-bus';

/** The payload of a command that needs none. */
export type None = Record<string, never>;

/** Hear events. */
export type Listens<T extends Record<string, unknown>> = Pick<EventBus<T>, 'on'>;
/** Announce them. */
export type Announces<T extends Record<string, unknown>> = Pick<EventBus<T>, 'emit'>;
/** Ask for things to be done, and for answers. */
export type Sends<
	T extends Record<string, unknown>,
	R extends Replies<T> = Record<never, never>
> = Pick<CommandBus<T, R>, 'dispatch' | 'ask'>;
/** Take on commands. */
export type Handles<
	T extends Record<string, unknown>,
	R extends Replies<T> = Record<never, never>
> = Pick<CommandBus<T, R>, 'handle'>;
