/**
 * Puts what the rule objects announce onto the event bus. They know nothing of the bus,
 * and nothing else needs to know of them to hear what they did.
 */
import type { EventBus } from '../components/events/bus';
import type { Events } from '../components/events/messages';
import type { Hunt } from '../components/hunt/hunt';
import type { Story } from '../components/story/story';
import type { Watcher } from '../components/watcher/watcher';

export type Announcers = { watcher?: Watcher; story?: Story; hunt?: Hunt };

export const publish = (events: EventBus<Events>, { watcher, story, hunt }: Announcers) => {
	const off = [
		watcher?.on((what) => events.emit('watcher.acted', { what })),
		story?.on((what) => events.emit('story.advanced', { what })),
		hunt?.on((event) => events.emit('search.reported', event))
	];
	return () => off.forEach((unsubscribe) => unsubscribe?.());
};
