/**
 * Puts what the rule objects announce onto the event bus. They know nothing of the bus,
 * and nothing else needs to know of them to hear what they did.
 */
import type { EventBus } from '$lib/core/messaging/bus';
import type { Events } from './messages';
import type { Hunt } from '$lib/features/search/hunt';
import type { Story } from '$lib/features/opening/story';
import type { Watcher } from '$lib/features/watcher/watcher';

export type Announcers = { watcher?: Watcher; story?: Story; hunt?: Hunt };

export const publish = (events: EventBus<Events>, { watcher, story, hunt }: Announcers) => {
	const off = [
		watcher?.on((what) => events.emit('watcher.acted', { what })),
		story?.on((what) => events.emit('story.advanced', { what })),
		hunt?.on((event) => events.emit('search.reported', event))
	];
	return () => off.forEach((unsubscribe) => unsubscribe?.());
};
