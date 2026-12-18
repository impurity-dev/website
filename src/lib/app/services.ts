/**
 * The composition root: where every service of the page is built, once per scope. Nothing else
 * makes a `Story`, a `Watcher` or a sound engine for the page, so a test or a second world builds
 * its own scopes and shares nothing.
 *
 *   app    sound, settings            lives as long as the page
 *   visit  story, watcher, avatar…    dropped and rebuilt for a new visit
 *   world  the render loop            lives with the 3D world
 */
import { FIXED_STEP, GameLoop, RENDER_LOOP, VISIT_CLOCK } from '#lib/core/game-loop';
import { Scope } from '#lib/core/scope';
import { SETTINGS, Settings } from '#lib/core/settings';
import { WINDOW, WindowService } from '#lib/core/window-service';
import { LIVE, Live } from '#lib/sims/system';
import { MAP_VIEW, MapView } from '#lib/sims/topology';
import { SOUND, AudioEngine, AudioRepository } from '#lib/kit/audio';
import { THEME_REPOSITORY, ThemeRepository } from '#lib/kit/shell';
import { SCANS, Scans } from '#lib/kit/identity';
import { INVENTORY, Inventory, InventoryRepository } from '#lib/kit/rewards';
import {
	FLEET,
	DroneFleet,
	Outages,
	RESTART_SECONDS,
	SERVICES,
	SERVICE_OUTAGES,
	WATCHER,
	Watcher,
	WatcherRepository
} from '#lib/kit/watcher';
import { WRIST, WristDeck } from '#lib/kit/wrist';
import { BLACKOUT, Blackout } from '#lib/visit/blackout';
import { AVATAR, createAvatar } from '#lib/visit/city/metropolis/index';
import { STORY, Story } from '#lib/visit/story';

export const createAppScope = (settings: Settings, windowService: WindowService) =>
	new Scope()
		.provide(SETTINGS, () => settings)
		.provide(WINDOW, () => windowService)
		.provide(
			THEME_REPOSITORY,
			(scope) => new ThemeRepository({ storage: scope.get(WINDOW).storage('local') })
		)
		.provide(
			SOUND,
			(scope) =>
				new AudioEngine({
					repository: new AudioRepository({ storage: scope.get(WINDOW).storage('local') })
				})
		);

/** What one visit holds: dropped with the scope, a new visit builds it all again. */
export const createVisitScope = (app: Scope) =>
	app
		.child()
		.provide(STORY, () => new Story())
		.provide(BLACKOUT, () => new Blackout())
		.provide(
			INVENTORY,
			(scope) =>
				new Inventory({
					repository: new InventoryRepository({
						storage: scope.get(WINDOW).storage('session')
					})
				})
		)
		.provide(
			WATCHER,
			(scope) =>
				new Watcher({
					repository: new WatcherRepository({
						storage: scope.get(WINDOW).storage('session')
					}),
					settings: scope.get(SETTINGS)
				})
		)
		.provide(FLEET, () => new DroneFleet())
		.provide(
			SERVICE_OUTAGES,
			() => new Outages({ count: SERVICES.length, seconds: RESTART_SECONDS })
		)
		.provide(SCANS, () => new Scans())
		.provide(WRIST, () => new WristDeck())
		.provide(AVATAR, () => createAvatar())
		.provide(LIVE, () => new Live())
		.provide(MAP_VIEW, () => new MapView())
		.provide(VISIT_CLOCK, () => new GameLoop({ fixedStep: FIXED_STEP }));

/** What the 3D world holds: its own per-frame loop, fed by Babylon. */
export const createWorldScope = (visit: Scope) =>
	visit.child().provide(RENDER_LOOP, () => new GameLoop());
