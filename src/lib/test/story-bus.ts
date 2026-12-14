/** A bus for a story to hold: the real one, so a story hears and says what the game does. */
import { EventBus } from '$lib/core/messaging/bus';

export const storyBus = <T extends Record<string, unknown>>() => new EventBus<T>();
