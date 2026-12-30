import { beforeAll, expect, vi } from 'vitest';
import { describeIntegration, integration } from '#lib/_test/integration';
import { createFakeScene } from '#lib/_test/lite-mock';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import { fakeVoxels } from '#lib/_test/voxels';
import { Settings } from '#lib/core/runtime/settings';
import { CityRealm, wardsNear } from './metropolis';
import { CitadelStoneWork } from './skyline/citadel';
import { SceneryWork } from './build/scenery';
import { createAvatar } from '#lib/visit/city/metropolis/life/avatar';
import { Live } from '#lib/sims/system';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

describeIntegration('the city realm as a list of systems', () => {
    let realm: CityRealm;
    beforeAll(async () => {
        realm = CityRealm.assemble({
            stone: await new CitadelStoneWork().run(),
            built: await new SceneryWork().run(),
            scene: createFakeScene(),
            shaders: new ShaderLibrary(),
            voxels: fakeVoxels(),
            districts: [],
            settings: new Settings({ matches: () => false }),
            engine: new Live(),
            body: createAvatar()
        });
    });

    integration('runs the world’s state, then the visitor, then each skin, then what the machines tell', () => {
        const names = realm.systems();
        const at = (name: string) => names.indexOf(name);
        expect(new Set(names).size).toBe(names.length);
        expect(names.at(0)).toBe('engine');
        expect(names.at(-1)).toBe('roadPower');
        for (const [before, after] of [
            ['engine', 'visitor'],
            ['visitor', 'ways'],
            ['ways', 'ocean'],
            ['ocean', 'lattice'],
            ['districts', 'shelter'],
            ['turn', 'fog'],
            ['clock', 'podStates'],
            ['podStates', 'pulsePower']
        ])
            expect(at(before)).toBeLessThan(at(after));
    });

    integration('does nothing while it is not shown, and a frame when it is', () => {
        realm.setActive(false);
        expect(() => realm.update(0.016)).not.toThrow();
        realm.setActive(true);
        expect(() => realm.update(0.016)).not.toThrow();
    });

    integration('hands back the same near wards each frame, not a new set', () => {
        expect(wardsNear('harbour')).toBe(wardsNear('harbour'));
        expect(wardsNear('harbour', 1)).not.toBe(wardsNear('harbour', 1));
    });
});
