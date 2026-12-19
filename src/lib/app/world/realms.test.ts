import { construct } from '#lib/core/make';
import { fakeVoxels } from '#lib/_test/voxels';
import { describe, expect, it, vi } from 'vitest';
import { DESTINATIONS, HIDEOUT } from '#lib/content/locations';
import { isBeatable, isPingable, isWarpable, type Realm } from '#lib/engine/scene/realm';
import { Settings } from '#lib/core/settings';
import type { SceneContext } from '@babylonjs/lite';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { buildRealm, REALMS, type RealmDef } from './realms';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

const fake = (id: string, more: object = {}): Realm =>
    ({
        id,
        theme: {},
        rig: vi.fn(),
        entry: vi.fn(),
        exit: vi.fn(),
        setActive: vi.fn(),
        update: vi.fn(),
        dispose: vi.fn(),
        ...more
    }) as unknown as Realm;

const build = {
    scene: {} as SceneContext,
    shaders: {} as ShaderLibrary,
    voxels: fakeVoxels(),
    make: construct,
    settings: new Settings({ matches: () => false })
};

describe('the realm registry', () => {
    it('has a realm for every section, and for the hideout, each once', () => {
        const ids = REALMS.map((r) => r.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const place of [...DESTINATIONS, HIDEOUT]) expect(ids).toContain(place.id);
        expect(ids.length).toBe(DESTINATIONS.length + 1);
    });

    it('takes a new place with one row, its fights told under its own id', () => {
        const told = vi.fn();
        const row: RealmDef = {
            id: 'novel',
            create: ({ onFight }) => {
                onFight({ won: true, signal: 1, landmarks: 2 });
                return fake('novel');
            }
        };
        const realm = buildRealm(row, build, (id) => (r) => told(id, r));
        expect(realm.id).toBe('novel');
        expect(told).toHaveBeenCalledWith('novel', { won: true, signal: 1, landmarks: 2 });
    });

    it('refuses a realm that is not the one registered', () => {
        const row: RealmDef = { id: 'a', create: () => fake('b') };
        expect(() => buildRealm(row, build, () => () => {})).toThrow(/registered as "a"/);
    });
});

describe('what a realm can do', () => {
    it('is asked for with a guard, not with a question mark', () => {
        const plain = fake('plain');
        const beaten = fake('beaten', { beat: vi.fn() });
        expect(isBeatable(plain)).toBe(false);
        expect(isBeatable(beaten)).toBe(true);
        expect(isPingable(beaten)).toBe(false);
        expect(isWarpable(fake('warp', { chaos: vi.fn() }))).toBe(true);
    });
});
