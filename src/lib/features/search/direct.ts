/**
 * Plays the search into the world: the visitor walks the city's streets, the eye acting its
 * part, and goes through the door when it is found. Returns the unsubscribe.
 */
import { EYE_ACTS } from '$lib/features/stealth';
import type { Listens, Sends } from '$lib/core/messaging/channels';
import type { CityCommands } from '$lib/features/city';
import type { ShellCommands } from '$lib/features/terminal';
import type { WatcherCommands } from '$lib/features/watcher';
import type { SearchEvents } from './messages';
import type { Sight } from '$lib/features/stealth';
import type { Hunt } from './hunt';

/** Signal lost to a mistimed move, and the least a search will ever leave you. */
const SCARE = { damage: 8, floor: 40 } as const;

type Channels = {
	events: Listens<SearchEvents>;
	commands: Sends<CityCommands & ShellCommands & WatcherCommands>;
};

export const directHunt = (hunt: Hunt, { events, commands }: Channels) => {
	let realm: string | undefined;
	let at: string | undefined;
	let sight: Sight | undefined;
	const off = [
		hunt.subscribe((snapshot) => {
			if (snapshot.realm !== realm) {
				realm = snapshot.realm;
				sight = undefined;
				at = snapshot.at;
			}
			// each street walked is walked in the city, where the camera follows
			if (realm && snapshot.at && snapshot.at !== at) {
				at = snapshot.at;
				commands.dispatch('city.go', { ward: at });
			}
			if (realm && snapshot.sight !== sight) {
				sight = snapshot.sight;
				commands.dispatch('watcher.script', { phase: EYE_ACTS[sight] });
			}
		}),
		events.on('search.reported', (event) => {
			if (event.type === 'caught') {
				commands.dispatch('watcher.scare', SCARE);
				return;
			}
			// the eye goes back to its own business
			commands.dispatch('watcher.dismiss', {});
			// through the door as though typed, once this move has finished being handled
			if (event.type === 'found')
				queueMicrotask(() => commands.dispatch('shell.run', { command: `cd /${event.realm}` }));
		})
	];
	return () => off.forEach((unsubscribe) => unsubscribe());
};
