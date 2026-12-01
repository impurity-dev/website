import type { Messaging } from '$lib/app/messages';
import type { ScriptedPhase, Watcher } from '$lib/features/watcher/watcher';
import { HUB_ID } from '$lib/content/locations';
import type { Sight, Story } from './story';

/** What the eye does in the world for each thing the opening says it is doing. */
const PHASES: Record<Sight, ScriptedPhase> = {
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
export const directStory = (story: Story, watcher: Watcher, { events, commands }: Messaging) => {
	let place = story.snapshot().place;
	let sight: Sight | undefined;
	let visited = false;
	const off = [
		story.subscribe((snapshot) => {
			if (snapshot.place !== place) {
				const from = place;
				place = snapshot.place;
				commands.dispatch('world.travel', { from, to: place });
			}
			if (snapshot.beat && snapshot.sight !== sight) {
				sight = snapshot.sight;
				watcher.script(sight ? PHASES[sight] : 'dormant');
			}
		}),
		events.on('story.advanced', ({ what: event }) => {
			if (event === 'caught') watcher.scare(SCARE.damage, SCARE.floor);
			// a clean start, with a quiet spell to look around in
			if (event === 'finished') {
				sight = undefined;
				watcher.restore();
			}
		}),
		events.on('watcher.acted', ({ what: event }) => {
			if (event === 'stirring') story.notify('stirring');
			if (event === 'intercept') story.notify('intercept');
			if (event === 'evaded') story.notify('evaded');
			if (event === 'seen') story.notify('seen');
			if (event === 'traced') story.notify('traced');
		}),
		events.on('service.killed', () => story.notify('rerouted')),
		events.on('world.arrived', ({ to }) => {
			if (story.active) return;
			if (to !== HUB_ID) {
				visited = true;
				story.notify('realm');
			} else if (visited) story.notify('home');
		})
	];
	return () => off.forEach((unsubscribe) => unsubscribe());
};
