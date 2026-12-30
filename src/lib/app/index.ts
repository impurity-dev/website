/** The one game of this page, built from the visit's services (`app/game/services.ts`). */
import { VISIT_CLOCK } from '#lib/core/machine/game-loop';
import { SETTINGS } from '#lib/core/runtime/settings';
import { BLACKOUT } from '#lib/visit/blackout';
import { INVENTORY } from '#lib/kit/rewards';
import { SCANS } from '#lib/kit/identity';
import { AVATAR } from '#lib/visit/city/metropolis/index';
import { LIVE } from '#lib/sims/system';
import { MAP_VIEW } from '#lib/sims/topology';
import { STORY } from '#lib/visit/story';
import { WATCHER } from '#lib/kit/watcher';
import { WRIST } from '#lib/player/wrist';
import { Game } from '#lib/app/game/game';
import { MESSAGES } from '#lib/app/stage/messages';
import { HUB } from '#lib/visit/city/hub';
import { AMBUSHES } from '#lib/visit/city/ambush';
import { ATMOSPHERE } from '#lib/app/audio/atmosphere';
import { AUDIO_DIRECTOR } from '#lib/app/audio/audio-director';
import { APP_LOADS } from '#lib/app/game/loading';
import type { Settings } from '#lib/core/runtime/settings';
import type { BrowserService } from '#lib/core/runtime/browser-service';
import { createAppScope, createVisitScope } from '#lib/app/game/services';

const build = (browserService: BrowserService, settings: Settings) => {
    /** What lives as long as the visit: the screens read their services from it. */
    const scope = createVisitScope(createAppScope(settings, browserService));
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
export const visitOf = (browserService: BrowserService, settings: Settings): Visit => (made ??= build(browserService, settings));
