/** The one game of this page, built from the visit's services (`app/services.ts`). */
import { VISIT_CLOCK } from '#lib/core/game-loop';
import { SETTINGS } from '#lib/core/settings';
import { BLACKOUT } from '#lib/visit/blackout';
import { INVENTORY } from '#lib/kit/rewards';
import { SCANS } from '#lib/kit/identity';
import { AVATAR } from '#lib/visit/city/metropolis/index';
import { LIVE } from '#lib/sims/system';
import { MAP_VIEW } from '#lib/sims/topology';
import { STORY } from '#lib/visit/story';
import { WATCHER } from '#lib/kit/watcher';
import { WRIST } from '#lib/kit/wrist';
import { Game } from './game';
import { Settings } from '#lib/core/settings';
import { WindowService } from '#lib/core/window-service';
import { createAppScope, createVisitScope } from './services';

/** What lives as long as the visit: the screens read their services from it. */
const windowService = new WindowService();
export const scope = createVisitScope(
	createAppScope(new Settings({ matches: windowService.matches }), windowService)
);

export const game = new Game({
	story: scope.get(STORY),
	blackout: scope.get(BLACKOUT),
	watcher: scope.get(WATCHER),
	inventory: scope.get(INVENTORY),
	wrist: scope.get(WRIST),
	scans: scope.get(SCANS),
	settings: scope.get(SETTINGS),
	loop: scope.get(VISIT_CLOCK),
	avatar: scope.get(AVATAR),
	live: scope.get(LIVE),
	mapView: scope.get(MAP_VIEW)
});
