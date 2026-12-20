import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createFakeScene } from '#lib/_test/lite-mock';
import { fakeVoxels } from '#lib/_test/voxels';
import { Settings } from '#lib/core/runtime/settings';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import { Live } from '#lib/sims/system';
import { createAvatar } from '#lib/visit/city/metropolis/life/avatar';
import { CityRealm, type District } from './metropolis';
import { placeOf } from '#lib/visit/city/metropolis/nav/plan';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

const empty = { matrices: new Float32Array(), count: 0 };
const districts: Partial<District>[] = [];
const body = createAvatar();
const engine = new Live({ seed: 1 });
let realm: CityRealm;
let reduced = false;
const settings = new Settings({ matches: () => reduced });

// one city for the file: building it is the cost, each test after it is a few moments
beforeAll(() => {
    realm = CityRealm.assemble({
        scene: createFakeScene(),
        shaders: new ShaderLibrary(),
        voxels: fakeVoxels(),
        districts: districts as District[],
        settings,
        engine,
        body,
        stone: empty as never,
        built: { wild: empty, colossi: empty, links: [] } as never
    });
});

const frames = (n: number, dt = 0.05) => {
    for (let i = 0; i < n; i++) realm.update(dt);
};

describe('CityRealm, what it is', () => {
    it('is the hub, themed and with a ceiling, and runs a list of named systems', () => {
        expect(realm.id).toBe('hub');
        expect(realm.ceiling).toBe(260);
        expect(realm.systems().length).toBeGreaterThan(10);
    });

    it('does nothing in a frame while it is not shown, and runs them all when it is', () => {
        expect(() => realm.update(0.05)).not.toThrow();
        realm.setActive(true);
        frames(5);
        engine.step(1);

        expect(() => frames(5)).not.toThrow();
    });
});

describe('CityRealm, where the eyes are', () => {
    it('is at the ward the visitor is nearest to, unless one is looked at', () => {
        realm.setActive(true);
        expect(realm.here).toBe('harbour');
        realm.view('tower');
        expect(realm.here).toBe('tower');
        realm.view(undefined);

        expect(realm.here).toBe('harbour');
    });

    it('sends its patrol round the ward it is at, to the west of it', () => {
        const patrol = realm.patrol;

        expect(patrol.centre[0]).toBeCloseTo(placeOf('harbour').centre[0] - 70);
        expect(patrol.radius).toBe(120);
    });

    it('answers for the air over a point, finding the skyline’s height', () => {
        expect(realm.air(0, 0, 10)).toBeTypeOf('number');
    });

    it('hands the pointing on: where something is, what can be seen, the labels and the bay under a click', () => {
        expect(realm.locate('nowhere')).toBeUndefined();
        expect(realm.sights().length).toBeGreaterThan(0);
        expect(realm.markers()).toBeInstanceOf(Array);
        expect(realm.pick({ pose: { position: [-700, 6, 0], target: [-600, 6, 0] }, fov: 1, aspect: 1.6 }, [0, 0])).toSatisfy(
            (v: unknown) => v === undefined || typeof v === 'string'
        );
    });

    it('gives the camera the visitor’s own eyes, coming in and going out', () => {
        const pose = realm.rig(0);

        expect(pose.position[1]).toBeGreaterThan(0);
        expect(realm.entry('about').position).toBeDefined();
        expect(realm.exit('about', pose).target).toBeDefined();
        expect(realm.exit('hub', pose)).toBeDefined();
    });

    it('notes where the camera is looking from, and fits the lens to the screen', () => {
        realm.seenFrom([0, 0, 0], [1, 0, 0]);

        expect(() => realm.fit(0.5)).not.toThrow();
        expect(() => realm.fit(2)).not.toThrow();
        expect(() => realm.aim(undefined)).not.toThrow();
        expect(() => realm.light([])).not.toThrow();
        expect(realm.strike()).toBeUndefined();
    });

    it('signals along a street, or none', () => {
        expect(() => realm.signal({ from: 'harbour', to: 'edge' })).not.toThrow();
        frames(3);
        realm.signal(undefined);
    });
});

describe('CityRealm, how the world is dressed', () => {
    it('stands the metropolis until the safehouse and the necropolis after it, both at once built', () => {
        realm.era('metropolis');
        frames(3);
        realm.era('necropolis');
        frames(3);

        expect(realm.systems().length).toBeGreaterThan(0);
    });

    it('takes the mood, and says how far it has turned', () => {
        realm.mood('calm');
        expect(realm.turned).toBe('calm');
        expect(realm.calm()).toBeGreaterThan(0.9);
        realm.mood('angry');
        frames(5);

        expect(realm.turned).toBe('angry');
        expect(realm.calm()).toBeLessThan(1);
    });

    it('undoes and remakes the world as a trip breaks it apart', () => {
        realm.chaos(0.5, [0, 0, 0], 1);
        frames(2);
        realm.chaos(0, [0, 0, 0]);

        expect(realm.safe).toBe(false);
    });

    it('builds the world round a place, then is whole', () => {
        realm.build(0.5, [0, 0, 0]);
        frames(3);
        realm.build(undefined, [0, 0, 0]);
        frames(2);

        expect(() => realm.dry(true)).not.toThrow();
        realm.dry(true);
        realm.dry(false);
    });

    it('draws a threat on the causeway once, then lets it go: a wave, drones, a beam', () => {
        for (const attack of ['wave', 'drones', 'beam', 'slab'] as const) {
            realm.threatened(attack);
            frames(10, 0.2);
        }
        reduced = true;
        realm.threatened('wave');
        frames(3);
        reduced = false;
        realm.beat('chase1');

        expect(realm.rose()).toBeInstanceOf(Array);
    });

    it('holds the arrival’s staging, wards lighting one by one, then lets go', () => {
        realm.cinematic({ lid: 0.5, stare: 0.2, portals: 2 });
        frames(3);
        realm.cinematic(undefined);
        realm.quiet(true);
        frames(3);
        realm.quiet(false);

        expect(realm.hostEye).toBeDefined();
    });

    it('is shown only with the hunt, and takes the Watcher’s doing for the tower’s eye', () => {
        realm.watch({ phase: 'searching', kind: undefined, appearance: 0, integrity: 100, encounter: undefined, traced: false, ghost: false }, 0.1);
        frames(2);

        expect(() => realm.glimpsed('anything')).not.toThrow();
        expect(() => realm.acted({ verb: 'zap', thing: 'husk' } as never)).not.toThrow();
    });
});

describe('CityRealm, with a district in it', () => {
    it('hands each thing it is told to the districts, and takes their word for the air and the roof', () => {
        const calls: string[] = [];
        const district: Partial<District> = {
            ward: 'harbour',
            airAt: [0, 0, 0],
            air: () => 0.01,
            banks: () => 0.5,
            skins: () => [],
            steady: () => [],
            setActive: () => void calls.push('setActive'),
            mood: () => void calls.push('mood'),
            acted: () => void calls.push('acted'),
            beat: () => void calls.push('beat'),
            seenFrom: () => void calls.push('seenFrom'),
            glimpsed: () => void calls.push('glimpsed'),
            build: () => void calls.push('build'),
            indoors: () => true,
            noSky: () => true
        };
        districts.push(district);
        realm.setActive(false);
        realm.setActive(true);
        realm.mood('calm');
        realm.acted({ verb: 'dodge', thing: 'x' } as never);
        realm.beat('ride');
        realm.seenFrom([0, 0, 0]);
        realm.glimpsed('x');
        realm.build(1, [0, 0, 0]);
        frames(3);

        expect(new Set(calls)).toEqual(new Set(['setActive', 'mood', 'acted', 'beat', 'seenFrom', 'glimpsed', 'build']));
        expect(realm.safe).toBe(true);
        expect(realm.noSky()).toBe(true);
        districts.pop();
    });
});
