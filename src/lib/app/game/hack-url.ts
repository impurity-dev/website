/**
 * The address that follows the app: `/` on the chooser, `/hack?state=<path>` inside the
 * interactive version, the path being the app's state (`app:world:stages:opening`, `app:boot`).
 */
import { parsePath } from '#lib/core/machine/state-machine';
import type { AppStatus } from './game';
import type { Stage } from '#lib/app/stage/stages';

export const HACK_PATH = '/hack';

/** The address as a route with its query, typed so the router can resolve it. */
export type HackRoute = '/' | `${typeof HACK_PATH}?${string}`;

/** The path and query for where the app is: what the address bar should say. */
export const hackAddress = (app: AppStatus, stage: Stage | undefined): { path: '/' | typeof HACK_PATH; search: string; route: HackRoute } => {
    if (app === 'chooser' || app === 'loading') return { path: '/', search: '', route: '/' };
    // the wait for the world's loads is the break-in's last moment: the address already says what comes next
    const named = app === 'loadingScan' ? 'scan' : app;
    const search: `?state=${string}` = `?state=app:${named === 'world' && stage ? `world:stages:${stage}` : named}`;
    return { path: HACK_PATH, search, route: `${HACK_PATH}${search}` };
};

/**
 * The state path an address asks for. The old short form (`world.opening`, `boot`) is read for a
 * release more, then removed. Undefined when it names nothing.
 */
export const readHackState = (state: string | null): string | undefined => {
    if (!state) return undefined;
    const path = state.startsWith('app:') ? state : `app:${state.replace(/^world\.(.+)$/, 'world:stages:$1')}`;
    try {
        parsePath(path);
        return path;
    } catch {
        return undefined;
    }
};
