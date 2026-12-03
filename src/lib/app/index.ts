/** The one experience of this page, built from the shared rule objects. */
import { get } from 'svelte/store';
import { blackout } from '$lib/features/blackout';
import { collection } from '$lib/features/rewards';
import { scanRequest } from '$lib/features/identity';
import { story } from '$lib/features/opening';
import { watcher } from '$lib/features/watcher';
import { createExperience } from './director';

export const experience = createExperience({
	story,
	blackout,
	watcher,
	collection,
	scanning: () => !!get(scanRequest)
});
