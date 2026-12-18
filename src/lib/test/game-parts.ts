import { FIXED_STEP, GameLoop } from '#lib/core/game-loop';
import { Settings } from '#lib/core/settings';
import type { GameProps } from '#lib/app/game';
import { Live } from '#lib/sims/system';
import { MapView } from '#lib/sims/topology';
import { Scans } from '#lib/kit/identity';
import { Inventory } from '#lib/kit/rewards';
import { Watcher } from '#lib/kit/watcher';
import { WristDeck } from '#lib/kit/wrist';
import { Blackout } from '#lib/visit/blackout';
import { createAvatar } from '#lib/visit/city/metropolis/index';
import { Story } from '#lib/visit/story';
import { inventoryRepository, watcherRepository } from './repositories';

/** Everything a `Game` is built from, each part new: a test names the ones it cares about. */
export const gameParts = (parts: Partial<GameProps> = {}): GameProps => ({
	story: new Story(),
	blackout: new Blackout(),
	watcher: new Watcher({ random: () => 0.5, repository: watcherRepository() }),
	inventory: new Inventory({ repository: inventoryRepository() }),
	wrist: new WristDeck(),
	scans: new Scans(),
	settings: new Settings({ matches: () => false }),
	loop: new GameLoop({ fixedStep: FIXED_STEP }),
	avatar: createAvatar(),
	live: new Live(),
	mapView: new MapView(),
	...parts
});
