import { describe, expect, it, vi } from 'vitest';
import { createShaderMaterial } from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import { undeclaredUniforms } from '#lib/_test/shader-uniforms';
import { introSnapshot } from '#lib/visit/city/metropolis/life/intro';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import { DOWN_SECONDS, DRONE_COUNT, DroneFleet } from './drone-fleet';
import { DroneFlock } from './flock';
import { divePosition, droneState, HULL, overTops } from './flight';
import { setShaderVector3 } from '@babylonjs/lite';
import { worldToScreen } from '#lib/engine/scene/framing';
import type { Patrol } from '#lib/engine/scene/realm';
import { huntLevel } from '#lib/kit/watcher/hunt/hunt-level';
import { beamFlicker, nearness, rounds, slowLid, twitch, unfold } from './horror';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

const patrol: Patrol = { centre: [0, 0, 0], radius: 40, height: 20, floor: 1 };
const quarry: [number, number, number] = [-60, 12, 0];
const view = {
    pose: {
        position: [-90, 14, 0] as [number, number, number],
        target: [0, 20, 0] as [number, number, number]
    },
    fov: 0.8,
    aspect: 16 / 9
};
const apart = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

describe('a diving drone', () => {
    it('comes in from far up to one side, and ends close in front, above the terminal', () => {
        const at = (t: number) => worldToScreen(view, divePosition(view, t));
        expect(at(0).depth).toBeGreaterThan(at(1).depth * 3);
        expect(at(0).at[1]).toBeGreaterThan(at(1).at[1]);
        for (const t of [0, 0.5, 1]) {
            expect(Math.abs(at(t).at[0])).toBeLessThan(1);
            expect(at(t).at[1]).toBeGreaterThan(0);
            expect(at(t).at[1]).toBeLessThan(1);
        }
        expect(divePosition(view, 7)).toEqual(divePosition(view, 1));
    });
});

describe('droneState', () => {
    const times = Array.from({ length: 200 }, (_, i) => i * 0.7);

    it('patrols inside its air, lighting the ground', () => {
        for (const t of times) {
            const { position, target } = droneState(1, 4, t, patrol, 0, quarry);
            expect(Math.hypot(position[0], position[2])).toBeLessThanOrEqual(patrol.radius + 1e-6);
            expect(position[1]).toBeGreaterThan(patrol.height - 2);
            expect(target[1]).toBe(patrol.floor);
        }
    });

    it('closes on you and turns its light on you as the hunt rises', () => {
        for (const t of times.slice(0, 20)) {
            const calm = droneState(0, 4, t, patrol, 0, quarry);
            const locked = droneState(0, 4, t, patrol, 1, quarry);
            expect(apart(locked.position, quarry)).toBeLessThan(16);
            expect(apart(locked.position, quarry)).toBeLessThan(apart(calm.position, quarry));
            expect(apart(locked.target, quarry)).toBeCloseTo(0);
        }
    });

    it('hunts as hard as the Watcher is looking, and not at all for a ghost', () => {
        expect(huntLevel(undefined)).toBe(0);
        expect(huntLevel(introSnapshot(undefined))).toBe(0);
        expect(huntLevel(introSnapshot('searching'))).toBeLessThan(huntLevel(introSnapshot('locked')));
        expect(huntLevel({ ...introSnapshot('locked'), ghost: true })).toBe(0);
    });
});

describe('DroneFlock', () => {
    const setup = () => {
        const shaders = new ShaderLibrary();
        const fleet = new DroneFleet();
        const flock = new DroneFlock({ scene: createFakeScene(), shaders, fleet });
        const fly = (seconds: number) => {
            let spots = flock.update(0, { patrol, snapshot: undefined, view });
            for (let t = 0; t < seconds; t += 0.1) spots = flock.update(0.1, { patrol, snapshot: undefined, view });
            return spots;
        };
        return { flock, fleet, shaders, fly };
    };

    it('declares every uniform its shaders read', () => {
        vi.mocked(createShaderMaterial).mockClear();
        const { shaders } = setup();
        for (const [options] of vi.mocked(createShaderMaterial).mock.calls) {
            const name = options.name!.includes('beam') ? 'beam' : 'watcher';
            expect(undeclaredUniforms(shaders.get(name), options.uniforms)).toEqual([]);
        }
    });

    it('lights one pool per drone in the air', () => {
        const { fly } = setup();
        expect(fly(1)).toHaveLength(DRONE_COUNT);
    });

    it('loses a killed drone and its light, then gets it back', () => {
        const { fleet, fly } = setup();
        fleet.kill(2);
        expect(fly(1)).toHaveLength(DRONE_COUNT - 1);
        expect(fly(DOWN_SECONDS)).toHaveLength(DRONE_COUNT);
    });

    it('never flies into anything: over whatever stands under it, and a killed one lands on it', () => {
        const shaders = new ShaderLibrary();
        const fleet = new DroneFleet();
        const flock = new DroneFlock({ scene: createFakeScene(), shaders, fleet });
        // a city of towers everywhere, taller than they patrol
        const air = () => 50;
        const heights = () =>
            vi
                .mocked(setShaderVector3)
                .mock.calls.filter(([, name]) => name === 'eyeCentre')
                .map(([, , at]) => (at as unknown as number[])[1]);
        vi.mocked(setShaderVector3).mockClear();
        for (let t = 0; t < 3; t += 0.1) flock.update(0.1, { patrol, snapshot: undefined, view, air });
        // every part of every drone, its ring clear of the tops
        expect(Math.min(...heights())).toBeGreaterThanOrEqual(50 + HULL.over - 1.2);
        fleet.kill(1);
        vi.mocked(setShaderVector3).mockClear();
        for (let t = 0; t < 4; t += 0.1) flock.update(0.1, { patrol, snapshot: undefined, view, air });
        expect(Math.min(...heights())).toBeGreaterThanOrEqual(50 + 0.6 - 1.2);
    });
});

describe('keeping over things', () => {
    it('lifts a point under the tops over them, and leaves one over them be', () => {
        const air = (x: number) => (x > 0 ? 30 : 5);
        expect(overTops([10, 12, 0], air)).toEqual([10, 30 + HULL.over, 0]);
        expect(overTops([-10, 12, 0], air)).toEqual([-10, 12, 0]);
        expect(overTops([10, 12, 0], undefined)).toEqual([10, 12, 0]);
    });
});

describe('what makes a drone horrible', () => {
    it('beats its beam like a heart, never out and never past full, faster as it hunts', () => {
        const lights = Array.from({ length: 400 }, (_, i) => beamFlicker(i * 0.05, 0, 1));
        expect(Math.min(...lights)).toBeGreaterThanOrEqual(0.45);
        expect(Math.max(...lights)).toBeLessThanOrEqual(1);
        expect(Math.max(...lights) - Math.min(...lights)).toBeGreaterThan(0.4);
        const beats = (alarm: number) => {
            let n = 0;
            let last = 0;
            for (let t = 0; t < 20; t += 0.02) {
                const v = beamFlicker(t, alarm, 0);
                if (v > 0.9 && last <= 0.9) n++;
                last = v;
            }
            return n;
        };
        expect(beats(1)).toBeGreaterThan(beats(0));
    });

    it('draws its eye slowly shut and up again, and keeps it open when it hunts', () => {
        const lids = Array.from({ length: 800 }, (_, i) => slowLid(i * 0.05, 2));
        expect(Math.min(...lids)).toBeLessThan(0.2);
        expect(Math.max(...lids)).toBeGreaterThan(0.6);
        expect(unfold(0, false)).toBe(0);
        expect(unfold(1, false)).toBeGreaterThan(unfold(0.5, false));
        expect(unfold(0, true)).toBe(1);
    });

    it('stops each round to look at you, and the rounds still lie inside its air and over the tops', () => {
        const air = () => 40;
        for (let i = 0; i < DRONE_COUNT; i++) {
            let stood = 0;
            let last = -1;
            for (let t = 0; t < 120; t += 0.1) {
                const { time, glance } = rounds(i, t);
                expect(time).toBeGreaterThanOrEqual(last);
                if (time === last) stood++;
                last = time;
                expect(glance).toBeGreaterThanOrEqual(0);
                expect(glance).toBeLessThanOrEqual(1);
                const { position } = droneState(i, DRONE_COUNT, time, patrol, 0, quarry);
                expect(Math.hypot(position[0], position[2])).toBeLessThanOrEqual(patrol.radius + 1e-6);
                expect(overTops(position, air)[1]).toBeGreaterThanOrEqual(40 + HULL.over);
            }
            expect(stood).toBeGreaterThan(5);
            expect(rounds(i, 1000).glance).toBeGreaterThanOrEqual(0);
        }
        expect(Math.max(...Array.from({ length: 300 }, (_, i) => rounds(0, i * 0.1).glance))).toBe(1);
    });

    it('falls jerking, wildly at first, and heard only when one is near', () => {
        expect(twitch(0)).toBe(1);
        expect(twitch(0.2)).toBeGreaterThan(twitch(10) - 1e-9);
        expect(twitch(-1)).toBe(0);
        expect(nearness(60)).toBe(0);
        expect(nearness(Infinity)).toBe(0);
        expect(nearness(5)).toBe(1);
        expect(nearness(20)).toBeGreaterThan(nearness(30));
    });

    it('tells how near the nearest drone in the air is, and none when they are away', () => {
        const flock = new DroneFlock({
            scene: createFakeScene(),
            shaders: new ShaderLibrary(),
            fleet: new DroneFleet()
        });
        for (let t = 0; t < 2; t += 0.1) flock.update(0.1, { patrol, snapshot: undefined, view });
        const near = flock.nearness;
        expect(near).toBeGreaterThanOrEqual(0);
        flock.hide();
        expect(flock.nearness).toBe(0);
    });

    it('keeps the same count down when killed, whatever it twitches', () => {
        const fleet = new DroneFleet();
        fleet.kill(3);
        expect(fleet.status().filter((left) => left > 0)).toHaveLength(1);
    });
});
