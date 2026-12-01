/**
 * Plays the search into the world: into the district's streets, the eye acting its part,
 * through the door when it is found. Returns the unsubscribe.
 */
import type { Messaging } from '$lib/app/messages';
import type { Sight } from '$lib/features/opening/story';
import type { ScriptedPhase, Watcher } from '$lib/features/watcher/watcher';
import { HUB_ID } from '$lib/content/locations';
import { streetId } from './districts';
import type { Hunt } from './hunt';

const PHASES: Record<Sight, ScriptedPhase> = {
	clear: 'dormant',
	turning: 'searching',
	sweeping: 'locked'
};

/** Signal lost to a mistimed move, and the least a search will ever leave you. */
const SCARE = { damage: 8, floor: 40 } as const;

export const directHunt = (hunt: Hunt, watcher: Watcher, { events, commands }: Messaging) => {
	let realm: string | undefined;
	let sight: Sight | undefined;
	const off = [
		hunt.subscribe((snapshot) => {
			if (snapshot.realm !== realm) {
				realm = snapshot.realm;
				sight = undefined;
				if (realm) commands.dispatch('world.travel', { from: HUB_ID, to: streetId(realm) });
			}
			if (realm && snapshot.sight !== sight) {
				sight = snapshot.sight;
				watcher.script(PHASES[sight]);
			}
		}),
		events.on('search.reported', (event) => {
			if (event.type === 'caught') return watcher.scare(SCARE.damage, SCARE.floor);
			// the eye goes back to its own business
			watcher.dismiss();
			if (event.type === 'left') commands.dispatch('world.travel', { from: HUB_ID, to: HUB_ID });
			// through the door as though typed, once this move has finished being handled
			if (event.type === 'found')
				queueMicrotask(() => commands.dispatch('shell.run', { command: `cd /${event.realm}` }));
		})
	];
	return () => off.forEach((unsubscribe) => unsubscribe());
};
