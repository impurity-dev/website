import type { EventBus, Events } from '../events/bus';
import type { Watcher, WatcherPhase } from '../watcher/watcher';
import { HUB_ID } from '$lib/world/locations';
import type { Sight, Story } from './story';

/** What the eye does in the world for each thing the opening says it is doing. */
const PHASES: Record<Sight, WatcherPhase> = {
	clear: 'dormant',
	turning: 'searching',
	sweeping: 'locked'
};

/** Signal lost to a mistimed move, and the least the opening will ever leave you. */
const SCARE = { damage: 12, floor: 40 } as const;

/**
 * Plays the opening into the world: takes you between places, makes the eye and drones act
 * their part, and passes later events to the crew for their tips. Returns the unsubscribe.
 */
export const directStory = (story: Story, watcher: Watcher, bus: EventBus<Events>) => {
	let place = story.snapshot().place;
	let sight: Sight | undefined;
	let visited = false;
	const off = [
		story.subscribe((snapshot) => {
			if (snapshot.place !== place) {
				const from = place;
				place = snapshot.place;
				bus.emit('goto', { from, to: place });
			}
			if (snapshot.beat && snapshot.sight !== sight) {
				sight = snapshot.sight;
				watcher.script(sight ? PHASES[sight] : 'dormant');
			}
		}),
		story.on((event) => {
			if (event === 'caught') watcher.scare(SCARE.damage, SCARE.floor);
			// a clean start, with a quiet spell to look around in
			if (event === 'finished') {
				sight = undefined;
				watcher.restore();
			}
		}),
		watcher.on((event) => {
			if (event === 'stirring') story.notify('stirring');
			if (event === 'intercept') story.notify('intercept');
			if (event === 'evaded') story.notify('evaded');
			if (event === 'seen') story.notify('seen');
			if (event === 'traced') story.notify('traced');
		}),
		bus.on('arrived', ({ to }) => {
			if (story.active) return;
			if (to !== HUB_ID) {
				visited = true;
				story.notify('realm');
			} else if (visited) story.notify('home');
		})
	];
	return () => off.forEach((unsubscribe) => unsubscribe());
};
