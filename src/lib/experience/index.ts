/** The one experience of this page, built from the shared rule objects. */
import { get } from 'svelte/store';
import { blackout } from '../components/blackout/game';
import { collection } from '../components/hunt/collection';
import { hunt } from '../components/hunt/hunt';
import { scanRequest } from '../components/identity/verify';
import { story } from '../components/story/story';
import { watcher } from '../components/watcher/store';
import { createExperience } from './director';

export const experience = createExperience({
	story,
	hunt,
	blackout,
	watcher,
	collection,
	scanning: () => !!get(scanRequest)
});
