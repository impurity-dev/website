/**
 * Puts what the rule objects announce onto the event bus. They know nothing of the bus,
 * and nothing else needs to know of them to hear what they did.
 */
import type { EventBus } from '$lib/core/messaging/bus';
import type { Events } from './messages';
import type { Story } from '$lib/features/opening';
import type { Watcher } from '$lib/features/watcher';

export type Announcers = { watcher?: Watcher; story?: Story };

/** Calls `run` each time the opening's beat changes (not on every change of its snapshot). */
const beats = (story: Story, run: (beat: string | undefined) => void) => {
	let last: string | undefined | null = null;
	return story.subscribe(({ beat }) => {
		const now = story.active ? beat : undefined;
		if (now === last) return;
		last = now;
		run(now);
	});
};

export const publish = (events: EventBus<Events>, { watcher, story }: Announcers) => {
	const off = [
		watcher?.on((what) => events.emit('watcher.acted', { what })),
		story?.on((what) => events.emit('story.advanced', { what })),
		story && beats(story, (beat) => events.emit('story.beat', { beat }))
	];
	return () => off.forEach((unsubscribe) => unsubscribe?.());
};
