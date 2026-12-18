/** The wrist deck on the left arm: the terminal and the channel as they come, and the menu. */
import { WristDeck } from './deck';
import { token } from '#lib/core/scope';

export { KEPT, WristDeck } from './deck';
export type { FeedEntry, Printed, WristLine, WristPage, WristSnapshot, WristState } from './deck';
export { serveWrist } from './serve';
export type { WristCommands, WristEvents } from './messages';

/** The deck of a visit. */
export const WRIST = token<WristDeck>('wrist');
