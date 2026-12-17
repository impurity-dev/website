import { Settings } from '#lib/core/settings';
import { Watcher } from './watcher';

const browser = typeof window !== 'undefined';

/** The one Watcher, shared by the terminal, the HUD and the viewport. */
export const watcher = new Watcher({
	storage: browser ? window.sessionStorage : undefined,
	settings: new Settings()
});
