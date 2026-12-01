/**
 * Plays the search into the world: into the district's streets, the eye acting its part,
 * through the door when it is found. Returns the unsubscribe.
 */
import { EYE_ACTS } from '$lib/features/stealth';
import type { Listens, Sends } from '$lib/core/messaging/channels';
import type { WorldCommands } from '$lib/engine/messages';
import type { ShellCommands } from '$lib/features/terminal';
import type { WatcherCommands } from '$lib/features/watcher';
import type { SearchEvents } from './messages';
import type { Sight } from '$lib/features/stealth';
import { HUB_ID } from '$lib/content/locations';
import { streetId } from './districts';
import type { Hunt } from './hunt';

/** Signal lost to a mistimed move, and the least a search will ever leave you. */
const SCARE = { damage: 8, floor: 40 } as const;

type Channels = {
	events: Listens<SearchEvents>;
	commands: Sends<WorldCommands & ShellCommands & WatcherCommands>;
};

export const directHunt = (hunt: Hunt, { events, commands }: Channels) => {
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
			if (event.type === 'left') commands.dispatch('world.travel', { from: HUB_ID, to: HUB_ID });
			// through the door as though typed, once this move has finished being handled
			if (event.type === 'found')
				queueMicrotask(() => commands.dispatch('shell.run', { command: `cd /${event.realm}` }));
		})
	];
	return () => off.forEach((unsubscribe) => unsubscribe());
};
