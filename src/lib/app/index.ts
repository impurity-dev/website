/** The one experience of this page, built from the shared rule objects. */
import { get } from 'svelte/store';
import { blackout } from '#lib/visit/blackout';
import { collection } from '#lib/kit/rewards';
import { scanRequest } from '#lib/kit/identity';
import { story } from '#lib/visit/story';
import { watcher } from '#lib/kit/watcher';
import { wrist } from '#lib/kit/wrist';
import { Settings } from '#lib/core/settings';
import { Experience } from './director';

export const experience = new Experience({
	story,
	blackout,
	watcher,
	collection,
	wrist,
	scanning: () => !!get(scanRequest),
	settings: new Settings()
});
