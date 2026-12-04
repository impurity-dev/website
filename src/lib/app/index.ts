/** The one experience of this page, built from the shared rule objects. */
import { get } from 'svelte/store';
import { blackout } from '$lib/visit/blackout';
import { collection } from '$lib/kit/rewards';
import { scanRequest } from '$lib/kit/identity';
import { story } from '$lib/visit/story';
import { watcher } from '$lib/kit/watcher';
import { createExperience } from './director';

export const experience = createExperience({
	story,
	blackout,
	watcher,
	collection,
	scanning: () => !!get(scanRequest)
});
