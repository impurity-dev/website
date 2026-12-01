/** The one experience of this page, built from the shared rule objects. */
import { get } from 'svelte/store';
import { blackout } from '$lib/features/blackout/game';
import { collection } from '$lib/features/rewards/collection';
import { hunt } from '$lib/features/search/hunt';
import { scanRequest } from '$lib/features/identity/verify';
import { story } from '$lib/features/opening/story';
import { watcher } from '$lib/features/watcher/store';
import { createExperience } from './director';

export const experience = createExperience({
	story,
	hunt,
	blackout,
	watcher,
	collection,
	scanning: () => !!get(scanRequest)
});
