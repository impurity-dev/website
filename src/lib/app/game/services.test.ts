import { describe, expect, it } from 'vitest';
import { VISIT_CLOCK } from '#lib/core/machine/game-loop';
import { SETTINGS } from '#lib/core/runtime/settings';
import { SOUND } from '#lib/kit/audio';
import { AVATAR } from '#lib/visit/city/metropolis/index';
import { STORY } from '#lib/visit/story';
import { WATCHER } from '#lib/kit/watcher';
import { Settings } from '#lib/core/runtime/settings';
import { BrowserService } from '#lib/core/runtime/browser-service';
import { BROWSER } from '#lib/core/runtime/browser-service';
import { THEME_REPOSITORY } from '#lib/kit/shell';
import { MESSAGES, STANDING } from '#lib/app/stage/messages';
import { ATMOSPHERE } from '#lib/app/audio/atmosphere';
import { AUDIO_DIRECTOR } from '#lib/app/audio/audio-director';
import { HUB } from '#lib/visit/city/hub';
import { AMBUSHES } from '#lib/visit/city/ambush';
import { EXPLORERS } from '#lib/kit/explore';
import { BLACKOUT } from '#lib/visit/blackout';
import { INVENTORY } from '#lib/kit/rewards';
import { FLEET, SERVICE_OUTAGES } from '#lib/kit/watcher';
import { SCANS } from '#lib/kit/identity';
import { WRIST } from '#lib/player/wrist';
import { CITIES, LIVE } from '#lib/sims/system';
import { MAP_VIEW } from '#lib/sims/topology';
import { RENDER_LOOP } from '#lib/core/machine/game-loop';
import { SHADER_LIBRARY } from '#lib/engine/shaders/library';
import { VOXELS } from '#lib/engine/voxels/lattice/factory';
import { WORLD_PARTS } from '#lib/app/host/host-parts';
import { createAppScope, createSceneScope, createVisitScope, createWorldScope } from './services';

describe('the scopes', () => {
    it('two roots share no service: a beat in one leaves the other unchanged', () => {
        const one = createVisitScope(createAppScope(new Settings({ matches: () => false }), new BrowserService()));
        const two = createVisitScope(createAppScope(new Settings({ matches: () => false }), new BrowserService()));
        const before = two.get(AVATAR).node;
        one.get(AVATAR).place('plaza:edge');
        expect(one.get(AVATAR).node).toBe('plaza:edge');
        expect(two.get(AVATAR).node).toBe(before);
        expect(one.get(STORY)).not.toBe(two.get(STORY));
    });

    it('a visit scope gives its own avatar and watcher, and one settings for the page', () => {
        const app = createAppScope(new Settings({ matches: () => false }), new BrowserService());
        const a = createVisitScope(app);
        const b = createVisitScope(app);
        expect(a.get(AVATAR)).not.toBe(b.get(AVATAR));
        expect(a.get(WATCHER)).not.toBe(b.get(WATCHER));
        expect(a.get(SETTINGS)).toBe(b.get(SETTINGS));
        expect(a.get(SOUND)).toBe(b.get(SOUND));
    });

    it('dropping a visit leaves the app scope working, and a new visit starts its clock afresh', () => {
        const app = createAppScope(new Settings({ matches: () => false }), new BrowserService());
        const first = createVisitScope(app);
        const clock = first.get(VISIT_CLOCK);
        let steps = 0;
        clock.fixed.add('count', () => void steps++);
        clock.advance(0.01); // less than a step: it is owed to the next frame
        first.dispose();
        expect(app.get(SOUND)).toBeDefined();
        const second = createVisitScope(app);
        const fresh = second.get(VISIT_CLOCK);
        expect(fresh).not.toBe(clock);
        fresh.fixed.add('count', () => void steps++);
        fresh.advance(0.01);
        expect(steps).toBe(0);
    });

    it('provides every token: each scope builds all it holds, and a part is injected once', () => {
        const app = createAppScope(new Settings({ matches: () => false }), new BrowserService());
        app.validate([SETTINGS, BROWSER, THEME_REPOSITORY, SOUND]);
        const visit = createVisitScope(app).validate([
            MESSAGES,
            STANDING,
            HUB,
            AMBUSHES,
            ATMOSPHERE,
            AUDIO_DIRECTOR,
            EXPLORERS,
            STORY,
            BLACKOUT,
            INVENTORY,
            WATCHER,
            FLEET,
            SERVICE_OUTAGES,
            SCANS,
            WRIST,
            AVATAR,
            CITIES,
            LIVE,
            MAP_VIEW,
            VISIT_CLOCK
        ]);
        const world = createWorldScope(visit).validate([RENDER_LOOP, WORLD_PARTS]);
        const scene = createSceneScope(world, {} as never).validate([SHADER_LIBRARY, VOXELS]);
        expect(scene.get(VOXELS)).toBe(scene.get(VOXELS));
        expect(visit.get(HUB)).toBe(visit.get(HUB));
    });
});
