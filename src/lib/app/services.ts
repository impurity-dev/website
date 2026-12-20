/**
 * The composition root: where every service of the page is built, once per scope. Nothing else
 * makes a `Story`, a `Watcher` or a sound engine for the page, so a test or a second world builds
 * its own scopes and shares nothing.
 *
 *   app    sound, settings            lives as long as the page
 *   visit  story, watcher, avatar…    dropped and rebuilt for a new visit
 *   world  the render loop            lives with the 3D world
 */
/* eslint-disable no-restricted-syntax -- the composition root: the one place the visit's services are built */
import type { EngineContext } from '@babylonjs/lite';
import { ShaderLibrary, SHADER_LIBRARY } from '#lib/engine/shaders/library';
import { VOXELS, VoxelFactory } from '#lib/engine/voxels/factory';
import { construct, MAKE } from '#lib/core/make';
import { FIXED_STEP, GameLoop, RENDER_LOOP, VISIT_CLOCK } from '#lib/core/game-loop';
import { Scope } from '#lib/core/scope';
import { SETTINGS, Settings } from '#lib/core/settings';
import { WINDOW, WindowService } from '#lib/core/window-service';
import { CITIES, createCity, LIVE, Live } from '#lib/sims/system';
import { MAP_VIEW, MapView } from '#lib/sims/topology';
import { SOUND, AudioEngine, AudioRepository } from '#lib/kit/audio';
import { THEME_REPOSITORY, ThemeRepository } from '#lib/kit/shell';
import { SCANS, Scans } from '#lib/kit/identity';
import { INVENTORY, Inventory, InventoryRepository } from '#lib/kit/rewards';
import { FLEET, DroneFleet, Outages, RESTART_SECONDS, SERVICES, SERVICE_OUTAGES, WATCHER, Watcher, WatcherRepository } from '#lib/kit/watcher';
import { WRIST, WristDeck } from '#lib/player/wrist';
import { BLACKOUT, Blackout } from '#lib/visit/blackout';
import { AVATAR, createAvatar } from '#lib/visit/city/metropolis/index';
import { createExplorer, EXPLORERS } from '#lib/kit/explore';
import { STORY, Story } from '#lib/visit/story';

import { EventBus } from '#lib/core/messaging/bus';
import { CommandBus } from '#lib/core/messaging/command-bus';
import { Hub, HUB } from '#lib/visit/city/hub';
import { AmbushDirector, AMBUSHES } from '#lib/visit/city/ambush';
import { MESSAGES, STANDING, type Commands, type Events, type Replies } from './messages';
import { WORLD_PARTS, WorldParts } from './world/parts';
import { ATMOSPHERE, AtmosphereMachine } from './atmosphere';
import { AUDIO_DIRECTOR, AudioDirector } from './audio-director';
import { APP_LOADS, createAppLoads } from './loading';

export const createAppScope = (settings: Settings, windowService: WindowService) =>
    new Scope()
        .provide(SETTINGS, () => settings)
        .provide(WINDOW, () => windowService)
        .provide(APP_LOADS, () => createAppLoads())
        .provide(THEME_REPOSITORY, (scope) => new ThemeRepository({ storage: scope.get(WINDOW).storage('local') }))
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
        .provide(MESSAGES, () => ({
            events: new EventBus<Events>(),
            commands: new CommandBus<Commands, Replies>()
        }))
        .provide(STANDING, (scope) => {
            const watcher = scope.get(WATCHER);
            return {
                get ghost() {
                    return watcher.snapshot().ghost;
                },
                get sheltered() {
                    return watcher.sheltered;
                }
            };
        })
        .provide(HUB, (scope) => new Hub({ watcher: scope.get(STANDING) }))
        .provide(
            AMBUSHES,
            (scope) =>
                new AmbushDirector({
                    channels: scope.get(MESSAGES),
                    body: scope.get(AVATAR),
                    options: { watcher: scope.get(STANDING), settings: scope.get(SETTINGS) }
                })
        )
        .provide(ATMOSPHERE, () => new AtmosphereMachine())
        .provide(AUDIO_DIRECTOR, () => new AudioDirector())
        .provide(EXPLORERS, () => createExplorer)
        .provide(STORY, (scope) => new Story({ explorers: scope.get(EXPLORERS) }))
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
        .provide(SERVICE_OUTAGES, () => new Outages({ count: SERVICES.length, seconds: RESTART_SECONDS }))
        .provide(SCANS, () => new Scans())
        .provide(WRIST, () => new WristDeck())
        .provide(AVATAR, () => createAvatar())
        .provide(CITIES, () => createCity)
        .provide(LIVE, (scope) => new Live({ cities: scope.get(CITIES) }))
        .provide(MAP_VIEW, () => new MapView())
        .provide(VISIT_CLOCK, () => new GameLoop({ fixedStep: FIXED_STEP }));

/** What one engine draws with: made once the engine exists, gone with the world. */
export const createSceneScope = (world: Scope, engine: EngineContext) =>
    world
        .child()
        .provide(SHADER_LIBRARY, () => new ShaderLibrary())
        .provide(VOXELS, () => new VoxelFactory({ engine }))
        .provide(MAKE, () => construct);

/** What the 3D world holds: its own per-frame loop, fed by Babylon. */
export const createWorldScope = (visit: Scope) =>
    visit
        .child()
        .provide(RENDER_LOOP, () => new GameLoop())
        .provide(WORLD_PARTS, () => new WorldParts());
