import { describe, expect, it } from 'vitest';
import { inWreck, LEGS, onWreckRoof, RUNS, WRECK_WAY, wordsOf } from '#lib/visit/street/ways/street-chase';
import { framed, inFrame, lensFor } from '#lib/engine/cameras/head';
import { worldToScreen } from '#lib/engine/scene/framing';
import { LOOK_AT, onFallingCar, runWay, standAt, WAY_AIMS } from './stands';
import { SIGNS } from '#lib/visit/street/signage/street-signs';
import { gridOf, OFF_CAR, RAIL, SHAKE, slideAt, STREET_FEET, streetPoint, TRAIN, TRAIN_FLOOR, WRECK } from '#lib/visit/street/street';

describe('the ways of the chase, aimed at', () => {
    it('aims at every way, each of a leg its own way round from where it begins', () => {
        expect(Object.keys(WAY_AIMS).sort()).toEqual(Object.keys(RUNS).sort());
        for (const leg of LEGS) {
            const [x0, , z0] = streetPoint(leg.from[1], leg.from[0], 0);
            const words = wordsOf(leg);
            const bearings = words.map((w) => Math.atan2(WAY_AIMS[w][0] - x0, WAY_AIMS[w][2] - z0));
            for (let i = 0; i < bearings.length; i++)
                for (let j = i + 1; j < bearings.length; j++) {
                    const apart = Math.abs(Math.atan2(Math.sin(bearings[i] - bearings[j]), Math.cos(bearings[i] - bearings[j])));
                    expect(apart, `${words[i]} ${words[j]}`).toBeGreaterThan(0.05);
                }
        }
    });
});

describe('running up the car as it comes down', () => {
    const way = runWay(`run:${WRECK_WAY}`);
    const along = (k: number) => way.pointOn(way.length * k).at;

    it('is where the way is once the car is down', () => {
        for (const k of [0.2, 0.4, 0.6]) expect(onFallingCar(along(k), WRECK.angle)).toEqual(along(k).map((v) => expect.closeTo(v, 6)));
    });

    it('carries the feet with the car: on its floor, lower the more it dips', () => {
        // a point on the aisle, half way up the front car
        const [u0, s0, lift] = inWreck(24);
        const [x, y, z] = streetPoint(s0, u0, STREET_FEET + (lift ?? 0));
        const [u, , s] = gridOf([x, y, z]);
        expect(Math.abs(s - RAIL.s)).toBeLessThan(1);
        expect(u).toBeLessThan(WRECK.pivot);
        const level = gridOf(onFallingCar([x, y, z], 0));
        const dipped = gridOf(onFallingCar([x, y, z], SHAKE.dip));
        // level: on the floor of the car, flat as it stood on its rail
        expect(level[1]).toBeGreaterThan(TRAIN_FLOOR);
        expect(level[1]).toBeLessThan(TRAIN_FLOOR + 2);
        expect(level[1]).toBeCloseTo(y, 6);
        // dipped by the pounce: the feet go down with the car, not through it
        expect(dipped[1]).toBeLessThan(level[1]);
        expect(level[1] - dipped[1]).toBeLessThan(TRAIN.car * SHAKE.dip);
    });

    it('carries the feet on its roof as on its floor: up it, the way runs on the roof', () => {
        const [u0, s0, lift] = onWreckRoof(24);
        const level = gridOf(onFallingCar(streetPoint(s0, u0, STREET_FEET + (lift ?? 0)), 0));
        expect(level[1]).toBeCloseTo(TRAIN_FLOOR + TRAIN.high + 0.35, 1);
        // the leap onto it is from the roof beside it, which does not move
        const [ru, rs, rl] = RUNS[WRECK_WAY][1];
        const roof = streetPoint(rs, ru, STREET_FEET + (rl ?? 0));
        expect(onFallingCar(roof, 0)).toEqual(roof);
    });

    it('leaves alone the second car, which does not move, and ground well off the car', () => {
        const inSecond = streetPoint(RAIL.s, WRECK.pivot + 10, TRAIN_FLOOR + 0.9);
        expect(onFallingCar(inSecond, 0)).toEqual(inSecond);
        const aside = streetPoint(RAIL.s + 20, -60, 1.6);
        expect(onFallingCar(aside, 0)).toEqual(aside);
    });

    it('carries the feet back with the car as it slides, and the leap off it lands on the second car', () => {
        const slid = slideAt(1.5);
        const [u0, s0, lift] = inWreck(20);
        const aisle = streetPoint(s0, u0, STREET_FEET + (lift ?? 0));
        const tilt = WRECK.angle + slid.tip;
        const [du, dy] = [
            gridOf(onFallingCar(aisle, tilt, slid.by))[0] - gridOf(onFallingCar(aisle, tilt))[0],
            gridOf(onFallingCar(aisle, tilt, slid.by))[1] - gridOf(onFallingCar(aisle, tilt))[1]
        ];
        expect(du).toBeCloseTo(slid.by[0], 6);
        expect(dy).toBeCloseTo(slid.by[1], 6);
        // where the leap off it begins goes with the car; where it lands, in the second, does not
        const marks = RUNS[WRECK_WAY];
        const at = (i: number) => streetPoint(marks[i][1], marks[i][0], STREET_FEET + (marks[i][2] ?? 0));
        const off = marks.findIndex((m) => m[0] === inWreck(OFF_CAR.back)[0]);
        expect(off).toBeGreaterThan(0);
        expect(gridOf(onFallingCar(at(off), tilt, slid.by))[0]).toBeCloseTo(gridOf(onFallingCar(at(off), tilt))[0] + slid.by[0], 6);
        expect(onFallingCar(at(off + 1), tilt, slid.by)).toEqual(at(off + 1));
        // and between, it goes from one to the other with no jump
        let last = onFallingCar(at(off), tilt, slid.by);
        for (let k = 0.05; k <= 1; k += 0.05) {
            const p = at(off).map((v, i) => v + (at(off + 1)[i] - v) * k) as [number, number, number];
            const now = onFallingCar(p, tilt, slid.by);
            expect(Math.hypot(now[0] - last[0], now[1] - last[1], now[2] - last[2])).toBeLessThan(1.5);
            last = now;
        }
    });
});

describe('the espresso bar on a phone', () => {
    // the crew channel on a 390x780 screen: it starts 7.2rem down (115px) and a call is about
    // 170px high (`Comms.svelte`); a screen point's y is -1 at the foot, 1 at the top
    const PHONE = { aspect: 390 / 780, height: 780, channel: { top: 115, high: 170 } } as const;

    it('hangs its name clear of the crew channel, and keeps the barista and the machine in view', () => {
        const fov = lensFor(PHONE.aspect);
        const view = { pose: framed(standAt('cafe'), fov), fov, aspect: PHONE.aspect };
        const sign = SIGNS.find((s) => s.id === 'caffe')!;
        const { at, depth } = worldToScreen(view, sign.at);
        const top = ((1 - (at[1] + sign.size / 2 / depth / Math.tan(fov / 2))) / 2) * PHONE.height;
        expect(depth).toBeGreaterThan(0);
        expect(top).toBeGreaterThan(PHONE.channel.top + PHONE.channel.high);
        expect(inFrame(view.pose, fov, PHONE.aspect, [LOOK_AT.barista, LOOK_AT.machine])).toBe(true);
    });
});
