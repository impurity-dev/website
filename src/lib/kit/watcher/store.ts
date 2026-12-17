import { Settings } from '#lib/core/settings';
import { browserStorage } from '#lib/core/storage';
import { Watcher } from './watcher';

/** The one Watcher, shared by the terminal, the HUD and the viewport. */
export const watcher = new Watcher({
	storage: browserStorage('session'),
	settings: new Settings()
});
