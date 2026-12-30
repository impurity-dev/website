import { VISIT_CLOCK } from '#lib/core/machine/game-loop';
import { SETTINGS, Settings } from '#lib/core/runtime/settings';
import { BrowserService } from '#lib/core/runtime/browser-service';
import type { Scope } from '#lib/core/lifecycle/scope';
import { ATMOSPHERE } from '#lib/app/audio/atmosphere';
import { AUDIO_DIRECTOR } from '#lib/app/audio/audio-director';
import type { GameProps } from '#lib/app/game/game';
import type { AppLoads } from '#lib/app/game/loading';
import { LoadableMachine } from '#lib/core/machine/loadable';
import { MESSAGES } from '#lib/app/stage/messages';
import { createAppScope, createVisitScope } from '#lib/app/game/services';
import { LIVE } from '#lib/sims/system';
import { MAP_VIEW } from '#lib/sims/topology';
import { SCANS } from '#lib/kit/identity';
import { INVENTORY } from '#lib/kit/rewards';
import { Watcher, WATCHER } from '#lib/kit/watcher';
import { WRIST } from '#lib/player/wrist';
import { BLACKOUT } from '#lib/visit/blackout';
import { AMBUSHES } from '#lib/visit/city/ambush';
import { HUB } from '#lib/visit/city/hub';
import { AVATAR } from '#lib/visit/city/metropolis/index';
import { STORY } from '#lib/visit/story';
import { watcherRepository } from './repositories';

/** The visit scope a test builds on: sure of the clock, the settings and a quiet Watcher. */
const testVisitScope = (overrides: (scope: Scope) => void = () => {}) => {
    const scope = createVisitScope(createAppScope(new Settings({ matches: () => false }), new BrowserService()));
    scope.override(
        WATCHER,
        (s) =>
            new Watcher({
                dice: { next: () => 0.5 },
                repository: watcherRepository(),
                settings: s.get(SETTINGS)
            })
    );
    overrides(scope);
    return scope;
};

/** What the app loads, all in already, with stand-in values nothing reads: the loading states go straight on. */
const loadedApp = (): AppLoads => {
    const one = <T>(id: string) => LoadableMachine.loaded(id, {} as T);
    return {
        fonts: one('fonts'),
        gpu: one('gpu'),
        code: one('viewport-code'),
        cubes: one('street-cubes'),
        scenery: one('scenery'),
        stone: one('citadel-stone'),
        face: one('face')
    };
};

/**
 * Everything a `Game` is built from, each part new from a visit scope of its own: a test names
 * the parts it cares about, and the rest (the hub, the ambushes, the standing) follow them.
 */
export const gameParts = (parts: Partial<GameProps> = {}): GameProps => {
    const scope = testVisitScope((s) => {
        const given = <K extends keyof GameProps>(key: K) => parts[key] as GameProps[K];
        if (parts.story) s.override(STORY, () => given('story'));
        if (parts.blackout) s.override(BLACKOUT, () => given('blackout'));
        if (parts.watcher) s.override(WATCHER, () => given('watcher'));
        if (parts.inventory) s.override(INVENTORY, () => given('inventory'));
        if (parts.wrist) s.override(WRIST, () => given('wrist'));
        if (parts.scans) s.override(SCANS, () => given('scans') as never);
        if (parts.settings) s.override(SETTINGS, () => given('settings'));
        if (parts.loop) s.override(VISIT_CLOCK, () => given('loop'));
        if (parts.avatar) s.override(AVATAR, () => given('avatar'));
        if (parts.live) s.override(LIVE, () => given('live'));
        if (parts.mapView) s.override(MAP_VIEW, () => given('mapView'));
        if (parts.atmosphere) s.override(ATMOSPHERE, () => given('atmosphere'));
        if (parts.audioDirector) s.override(AUDIO_DIRECTOR, () => given('audioDirector'));
        if (parts.messages) s.override(MESSAGES, () => given('messages'));
        if (parts.hub) s.override(HUB, () => given('hub'));
        if (parts.ambushes) s.override(AMBUSHES, () => given('ambushes'));
    });
    return {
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
        loads: parts.loads ?? loadedApp()
    };
};
