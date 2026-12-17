/**
 * The address that follows the app: `/` on the chooser, `/hack?state=<path>` inside the
 * interactive version, the path being the app's state (`app:world:stages:opening`, `app:boot`).
 */
import { parsePath } from '#lib/core/machine';
import type { AppStatus } from './director';
import type { Stage } from './stages';

export const HACK_PATH = '/hack';

/** The path and query for where the app is: what the address bar should say. */
export const hackAddress = (
	app: AppStatus,
	stage: Stage | undefined
): { path: '/' | typeof HACK_PATH; search: string } =>
	app === 'chooser'
		? { path: '/', search: '' }
		: {
				path: HACK_PATH,
				search: `?state=app:${app === 'world' && stage ? `world:stages:${stage}` : app}`
			};

/**
 * The state path an address asks for. The old short form (`world.opening`, `boot`) is read for a
 * release more, then removed. Undefined when it names nothing.
 */
export const readHackState = (state: string | null): string | undefined => {
	if (!state) return undefined;
	const path = state.startsWith('app:')
		? state
		: `app:${state.replace(/^world\.(.+)$/, 'world:stages:$1')}`;
	try {
		parsePath(path);
		return path;
	} catch {
		return undefined;
	}
};
