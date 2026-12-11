/**
 * The address that follows the app: `/` on the chooser, `/hack?state=<app>[.<scene>]` inside the
 * interactive version.
 */
import type { AppStatus } from './director';
import type { Scene } from './scenes';

export const HACK_PATH = '/hack';

/** The path and query for where the app is: what the address bar should say. */
export const hackAddress = (
	app: AppStatus,
	scene: Scene | undefined
): { path: '/' | typeof HACK_PATH; search: string } =>
	app === 'chooser'
		? { path: '/', search: '' }
		: {
				path: HACK_PATH,
				search: `?state=${app === 'world' && scene ? `world.${scene}` : app}`
			};
