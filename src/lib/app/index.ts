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
import { WRIST } from '#lib/player/wrist';
import { Game } from './game';
import { MESSAGES } from './messages';
import { HUB } from '#lib/visit/city/hub';
import { AMBUSHES } from '#lib/visit/city/ambush';
import { ATMOSPHERE } from './atmosphere';
import { AUDIO_DIRECTOR } from './audio-director';
import { APP_LOADS } from './loading';
import type { Settings } from '#lib/core/settings';
import type { WindowService } from '#lib/core/window-service';
import { createAppScope, createVisitScope } from './services';

const build = (windowService: WindowService, settings: Settings) => {
    /** What lives as long as the visit: the screens read their services from it. */
    const scope = createVisitScope(createAppScope(settings, windowService));
    // eslint-disable-next-line no-restricted-syntax -- the composition root: the one place the visit's services are built
    const game = new Game({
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
        mapView: scope.get(MAP_VIEW),
        atmosphere: scope.get(ATMOSPHERE),
        audioDirector: scope.get(AUDIO_DIRECTOR),
        messages: scope.get(MESSAGES),
        hub: scope.get(HUB),
        ambushes: scope.get(AMBUSHES),
        loads: scope.get(APP_LOADS)
    });
    return { scope, game };
};

type Visit = ReturnType<typeof build>;
let made: Visit | undefined;

/**
 * The one visit of this page, built on first ask from the layout's window and settings: the
 * résumé page hands over to the terminal through it, so both must name the same one.
 */
export const visitOf = (windowService: WindowService, settings: Settings): Visit => (made ??= build(windowService, settings));
