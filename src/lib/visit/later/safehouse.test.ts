import { fakeVoxels } from '#lib/_test/voxels';
import { LENS } from '#lib/engine/cameras/head';
import { Settings } from '#lib/core/runtime/settings';
import { describe, expect, it, vi } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { createFakeScene } from '#lib/_test/lite-mock';
import { updateStorageBuffer } from '@babylonjs/lite';
import { armVoxels, figureVoxels } from '#lib/engine/voxels/figures/figure-voxels';
import { Motion } from '#lib/engine/voxels/block';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import { worldToScreen } from '#lib/engine/scene/framing';
import { CREW, buildSafehouseVoxels, JAR, freed, ROOM, SAFEHOUSE_SCALE, SafehouseRealm, safehouseRig } from './safehouse';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

describe('the safehouse', () => {
    const voxels = buildSafehouseVoxels(seededRandom(1));

    it('is an island of leaked memory: blocks underfoot, each with a header lit green, and no walls', () => {
        const floor = voxels.filter((v) => Math.abs(v.p[1] + 0.6) < 0.1 && Math.hypot(v.p[0], v.p[2]) < 15);
        expect(floor.length).toBeGreaterThan(200);
        const headers = floor.filter((v) => (v.e ?? 0) > 0.25);
        expect(headers.length).toBeGreaterThan(floor.length / 8);
        expect(headers.length).toBeLessThan(floor.length / 2);
        // open on every side: nothing stands at the old walls' height round it
        expect(voxels.some((v) => Math.abs(v.p[0]) === ROOM.halfX && v.p[1] > 10)).toBe(false);
        expect(voxels.length).toBeLessThan(12_000);
    });

    it('floats in the live heap, blocks churning at a distance, none of its pointers leading here', () => {
        const heap = voxels.filter((v) => Math.hypot(v.p[0], v.p[2] + 2) > 30);
        expect(heap.filter((v) => v.m === Motion.Blink).length).toBeGreaterThan(60);
        // pointers strung between its blocks (their cubes, 0.2 and 0.35 across), none to here
        const strands = voxels.filter((v) => v.s === 0.2 || v.s === 0.35);
        expect(strands.length).toBeGreaterThan(100);
        for (const v of strands) expect(Math.hypot(v.p[0], v.p[2] + 2)).toBeGreaterThan(22);
    });

    it('keeps ORIN’s drone in a jar, its eye blinking, and turns the head to it when told', () => {
        const inJar = voxels.filter((v) => Math.hypot(v.p[0] - JAR[0], v.p[2] - JAR[2]) < 1);
        expect(inJar.some((v) => v.m === Motion.Blink && (v.e ?? 0) > 2)).toBe(true);
        expect(inJar.some((v) => v.m === Motion.Bob)).toBe(true);
        const realm = new SafehouseRealm({
            settings: new Settings({ matches: () => false }),
            scene: createFakeScene() as never,
            shaders: new ShaderLibrary(),
            voxels: fakeVoxels(),
            random: seededRandom(2)
        });
        expect(realm.locate('jar')).toEqual(JAR.map((v) => v * SAFEHOUSE_SCALE));
        // told to look at it, the head comes round to it
        const before = realm.rig(0).target;
        realm.focus('', 'jar');
        for (let k = 0; k < 60; k++) realm.update(0.1);
        const after = realm.rig(0).target;
        const toJar = (p: readonly number[]) => Math.hypot(...p.map((v, i) => v - JAR[i] * SAFEHOUSE_SCALE));
        expect(toJar(after)).toBeLessThan(toJar(before));
    });

    it('has the two of them standing in view, eyes lit', () => {
        for (const { at, glow } of CREW) {
            const voxels = figureVoxels(at, glow);
            const visor = voxels.filter((v) => (v.e ?? 0) >= 1.5);
            expect(visor).toHaveLength(5);
            // a person's proportions: tall, and widest at the shoulders and arms
            const heights = voxels.map((v) => v.p[1] - at[1]);
            const widths = voxels.map((v) => Math.abs(v.p[0] - at[0]));
            expect(Math.max(...heights)).toBeGreaterThan(Math.max(...widths) * 3.5);
        }
    });

    it('gives a speaker a raised hand', () => {
        const [{ at, glow }] = CREW;
        const top = (raised: boolean) => Math.max(...armVoxels(at, glow, raised).map((v) => v.p[1]));
        expect(top(true)).toBeGreaterThan(top(false));
    });

    it('names them, marks who is talking, and widens its view on a narrow screen', () => {
        const realm = new SafehouseRealm({
            settings: new Settings({ matches: () => false }),
            scene: createFakeScene(),
            shaders: new ShaderLibrary(),
            voxels: fakeVoxels(),
            random: seededRandom(2)
        });
        realm.setActive(true);
        realm.speak('orin');
        expect(realm.markers().map((m) => [m.label, m.state])).toEqual([
            ['VESPER', 'idle'],
            ['ORIN', 'focused']
        ]);
        realm.fit(0.46);
        // both of them, arms and all, fit across an upright phone
        const pose = safehouseRig(0);
        for (const { at } of CREW) {
            for (const x of [at[0] - 2.4, at[0] + 2.4]) {
                const view = { pose, fov: realm.fov!, aspect: 0.46 };
                expect(Math.abs(worldToScreen(view, [x, at[1] + 5, at[2]]).at[0])).toBeLessThan(1);
            }
        }
        realm.fit(1.7);
        expect(realm.fov).toBe(LENS.wide);
    });

    it('can come undone, so the crew’s portal is walked through as a door is', () => {
        const realm = new SafehouseRealm({
            settings: new Settings({ matches: () => false }),
            scene: createFakeScene(),
            shaders: new ShaderLibrary(),
            voxels: fakeVoxels(),
            random: seededRandom(2)
        });
        expect(realm.chaos).toBeTypeOf('function');
        realm.chaos?.(0.5, [0, 0, 0]);
    });

    it('is stood in, not circled: the head comes round to whoever is talking, and back', () => {
        const realm = new SafehouseRealm({
            settings: new Settings({ matches: () => false }),
            scene: createFakeScene(),
            shaders: new ShaderLibrary(),
            voxels: fakeVoxels(),
            random: seededRandom(2)
        });
        expect(realm.firstPerson).toBe(true);
        const settle = () => {
            for (let t = 0; t < 6; t += 0.05) realm.update(0.05);
            return realm.rig(0);
        };
        const ahead = settle();
        realm.speak(CREW[0].name);
        const turned = settle();
        expect(turned.position).toEqual(ahead.position);
        const side = Math.sign(CREW[0].at[0]);
        expect(Math.sign(turned.target[0] - ahead.target[0])).toBe(side);
        expect(realm.locate(CREW[0].name)).toBeDefined();
        realm.speak(undefined);
        expect(settle().target[0]).toBeCloseTo(ahead.target[0], 0);
    });

    it('puts the names where the crew channel cannot cover them', () => {
        const realm = new SafehouseRealm({
            settings: new Settings({ matches: () => false }),
            scene: createFakeScene(),
            shaders: new ShaderLibrary(),
            voxels: fakeVoxels(),
            random: seededRandom(2)
        });
        const view = { pose: realm.rig(0), fov: 0.8, aspect: 16 / 9 };
        // the view and the names are in the world's units, made larger together
        expect(view.pose.position[2]).toBeCloseTo(safehouseRig(0).position[2] * SAFEHOUSE_SCALE);
        for (const { at } of realm.markers()) {
            const [, y] = worldToScreen(view, at).at;
            expect(y).toBeLessThan(0.3);
            expect(y).toBeGreaterThan(-0.75);
        }
    });

    it('keeps the camera inside, with a clear view of both', () => {
        for (let t = 0; t < 60; t += 3) {
            const { position } = safehouseRig(t);
            expect(Math.abs(position[0])).toBeLessThan(ROOM.halfX);
            expect(position[2]).toBeGreaterThan(ROOM.front);
        }
    });
});

describe('the arms of the two', () => {
    it('raises the speaker’s and puts the resting one away, and back', () => {
        const realm = new SafehouseRealm({
            settings: new Settings({ matches: () => false }),
            scene: createFakeScene(),
            shaders: new ShaderLibrary(),
            voxels: fakeVoxels(),
            random: seededRandom(2)
        });
        /** Whether VESPER's resting arms, and the raised one, are there. */
        const arms = () => {
            realm.update(0.1);
            const table = vi.mocked(updateStorageBuffer).mock.calls.at(-1)![2] as unknown as Float32Array;
            return [table[2 * 4 + 1], table[3 * 4 + 1]];
        };
        expect(arms()).toEqual([1, 0]);
        realm.speak('vesper');
        expect(arms()).toEqual([0, 1]);
        realm.speak(undefined);
        expect(arms()).toEqual([1, 0]);
    });

    it('comes apart when valgrind frees it, slowly then fast, and is made whole again after', () => {
        expect(freed(0)).toBe(0);
        expect(freed(1)).toBeLessThan(freed(3));
        expect(freed(10)).toBeLessThan(1);
        const realm = new SafehouseRealm({
            settings: new Settings({ matches: () => false }),
            scene: createFakeScene() as never,
            shaders: new ShaderLibrary(),
            voxels: fakeVoxels(),
            random: seededRandom(4)
        });
        const cells = (realm as unknown as { cells: { setChaos: (a: number) => void } }).cells;
        const chaos = vi.spyOn(cells, 'setChaos');
        realm.update(1);
        expect(chaos).not.toHaveBeenCalled();
        realm.beat('valgrind');
        realm.update(2);
        expect(chaos.mock.calls.at(-1)![0]).toBeCloseTo(freed(2));
        realm.beat('flee1');
        expect(chaos.mock.calls.at(-1)![0]).toBe(0);
    });

    it('draws the sweep once as its beat begins, and a skip mid-beat leaves no light behind', () => {
        const realm = new SafehouseRealm({
            settings: new Settings({ matches: () => false }),
            scene: createFakeScene() as never,
            shaders: new ShaderLibrary(),
            voxels: fakeVoxels(),
            random: seededRandom(3)
        });
        const set = vi.spyOn((realm as unknown as { lamp: { set: () => void } }).lamp, 'set');
        const power = () => (set.mock.lastCall as unknown as [{ power: number } | undefined])[0]?.power;
        realm.update(0.1);
        expect(power()).toBeUndefined();
        realm.beat('round');
        realm.update(3);
        expect(power()).toBeGreaterThan(0.3);
        // the same beat again does not begin it again
        realm.beat('round');
        realm.update(4);
        expect(power()).toBeUndefined();
        realm.beat('drone');
        realm.update(1.5);
        expect(power()).toBeGreaterThan(0);
        // skipped: the beat is gone and so is the light
        realm.beat(undefined);
        realm.update(0.1);
        expect(power()).toBeUndefined();
        realm.dispose();
    });
});
