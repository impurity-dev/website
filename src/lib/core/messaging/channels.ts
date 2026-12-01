/** The halves of the two buses that a part needs, typed to only what it knows of. */
import type { EventBus } from './bus';
import type { CommandBus } from './command-bus';

/** Hear events. */
export type Listens<T extends Record<string, unknown>> = Pick<EventBus<T>, 'on'>;
/** Announce them. */
export type Announces<T extends Record<string, unknown>> = Pick<EventBus<T>, 'emit'>;
/** Ask for things to be done. */
export type Sends<T extends Record<string, unknown>> = Pick<CommandBus<T>, 'dispatch'>;
