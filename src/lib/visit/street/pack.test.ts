import { describe, expect, it } from 'vitest';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { DROP, SLIDER, slideInReach, ENTER, leapOf, Pack, PACK, POUNCE, POUNCE_SECONDS, pressed, RUSH, THROWN } from './pack';

const run = (pack: Pack, from: number, to: number) => {
    for (let x = from; x <= to; x++) {
        pack.see([x, 0, 0]);
        pack.step(1 / 32);
    }
};
const wait = (pack: Pack, seconds: number) => {
    for (let t = 0; t < seconds; t += 0.05) pack.step(0.05);
};
const first = (pack: Pack) => pack.head()!;

describe('the pack on your heels', () => {
    it('comes from behind you, and closes while you stand', () => {
        const pack = new Pack();
        pack.start([31, 0, 0], [0, 0, 0]);
        expect(first(pack)[0]).toBeCloseTo(31 - PACK.start);
        wait(pack, 2);
        expect(first(pack)[0]).toBeCloseTo(31 - PACK.near);
        expect(pack.chasers().filter(Boolean).length).toBeGreaterThan(4);
    });

    it('goes only where you went, round your corners', () => {
        const pack = new Pack();
        pack.start([0, 0, 0]);
        run(pack, 1, 40);
        for (let z = 1; z <= 40; z++) pack.see([40, 0, z]);
        wait(pack, 0.3);
        for (const chaser of pack.chasers()) {
            if (!chaser) continue;
            const [x, , z] = chaser.at;
            expect(Math.min(Math.abs(z), Math.abs(x - 40))).toBeLessThanOrEqual(PACK.aside + 1e-6);
        }
    });

    it('is never left far behind', () => {
        const pack = new Pack();
        pack.start([0, 0, 0]);
        for (let x = 1; x <= 100; x++) pack.see([x, 0, 0]);
        pack.step(0.01);
        expect(first(pack)[0]).toBeCloseTo(100 - PACK.far);
    });

    it('takes you when you are caught, and stops short for the snow globe', () => {
        const taken = new Pack();
        const held = new Pack();
        for (const pack of [taken, held]) pack.start([31, 0, 0], [0, 0, 0]);
        taken.take();
        held.hold();
        wait(taken, 1);
        wait(held, 1);
        expect(first(taken)[0]).toBeCloseTo(31 - PACK.on);
        expect(first(held)[0]).toBeCloseTo(31 - PACK.held);
    });

    it('starts again where you are put, rather than crossing to it', () => {
        const pack = new Pack();
        pack.start([31, 0, 0], [0, 0, 0]);
        const there: Vec3Tuple = [500, 0, 500];
        pack.see(there);
        expect(pack.head()).toBeUndefined();
        expect(pack.chasers().every((c) => c === undefined)).toBe(true);
    });

    it('pounces: crouches, leaps up and at you, and comes down just short of your feet', () => {
        const pack = new Pack();
        pack.start([31, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        const before = pack.chasers()[0]!.at;
        pack.pounce(0);
        wait(pack, POUNCE.crouch * 0.9);
        expect(pack.chasers()[0]!.at[0]).toBeCloseTo(before[0], 0);
        wait(pack, POUNCE.flight / 2);
        const mid = pack.chasers()[0]!.at;
        expect(mid[1]).toBeGreaterThan(POUNCE.high * 0.5);
        expect(mid[0]).toBeGreaterThan(before[0] + 1);
        expect(pack.pouncer()).toEqual(mid);
        expect(pack.chasers()[0]!.glitch).toBeGreaterThanOrEqual(POUNCE.torn);
        wait(pack, POUNCE.flight / 2 + 0.1);
        const down = pack.chasers()[0]!.at;
        expect(31 - down[0]).toBeCloseTo(POUNCE.short, 0);
        expect(down[1]).toBeCloseTo(0, 1);
        expect(leapOf(POUNCE_SECONDS)).toBeCloseTo(1);
        // over: back among the rest, never torn into being
        pack.land(0);
        expect(pack.pouncer()).toBeUndefined();
        expect(pack.chasers()[0]!.glitch).toBe(0);
    });

    it('stops a pouncer where it was hit, in the air, as it goes', () => {
        const pack = new Pack();
        pack.start([31, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        pack.pounce(0);
        wait(pack, POUNCE.crouch + POUNCE.flight / 2);
        pack.stop(0);
        const hit = pack.chasers()[0]!.at;
        wait(pack, 1);
        expect(pack.chasers()[0]!.at[1]).toBeCloseTo(hit[1], 6);
        // the head lets go of it
        expect(pack.pouncer()).toBeUndefined();
    });

    it('rushes in to stand in your reach, and is thrown back when struck', () => {
        const pack = new Pack();
        pack.start([31, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        pack.rush(1);
        wait(pack, RUSH.close + 0.5);
        const close = pack.chasers()[1]!.at;
        expect(Math.hypot(31 - close[0], close[2])).toBeCloseTo(RUSH.reach, 0);
        pack.throw(1);
        wait(pack, THROWN.seconds + 0.1);
        const thrown = pack.chasers()[1]!.at;
        expect(31 - thrown[0]).toBeGreaterThan(RUSH.reach + THROWN.far * 0.8);
        expect(pack.chasers()[1]!.glitch).toBe(1);
    });

    it('comes at you several at once in an ambush', () => {
        const pack = new Pack();
        pack.start([31, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        pack.pounce(0);
        pack.rush(2);
        wait(pack, RUSH.close + 0.1);
        const [a, b] = [pack.chasers()[0]!.at, pack.chasers()[2]!.at];
        expect(a[1]).toBeGreaterThan(1);
        expect(31 - b[0]).toBeLessThan(RUSH.reach + 0.5);
    });

    it('presses harder the further the chase goes: nearer, faster, torn', () => {
        expect(pressed(0)).toEqual({ near: PACK.near, speed: PACK.speed, torn: 0 });
        expect(pressed(1)).toEqual({ near: PACK.closest, speed: PACK.fastest, torn: PACK.torn });
        const near = (pressure: number) => {
            const pack = new Pack();
            pack.press(pressure);
            pack.start([31, 0, 0], [0, 0, 0]);
            wait(pack, 3);
            return 31 - first(pack)[0];
        };
        expect(near(0)).toBeCloseTo(PACK.near);
        expect(near(1)).toBeCloseTo(PACK.closest);
        const torn = new Pack();
        torn.press(1);
        torn.start([31, 0, 0], [0, 0, 0]);
        // (each comes into being as it is first seen)
        torn.chasers();
        wait(torn, 3);
        expect(torn.chasers()[0]!.glitch).toBeCloseTo(PACK.torn);
    });

    it('keeps one waiting on a ledge, and drops it in among the rest behind you', () => {
        const pack = new Pack();
        pack.start([31, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        const ledge: [number, number, number] = [26, 9, 3];
        pack.perch(3, ledge);
        wait(pack, 1);
        expect(pack.chasers()[3]!.at).toEqual(ledge);
        expect(pack.perched(3)).toBe(true);
        // the head is not drawn to one that only waits
        expect(pack.pouncer()).toBeUndefined();
        pack.drop(3);
        wait(pack, DROP.seconds / 2);
        expect(pack.pouncer()).toBeDefined();
        const falling = pack.chasers()[3]!.at;
        expect(falling[1]).toBeLessThan(ledge[1]);
        expect(falling[1]).toBeGreaterThan(0);
        wait(pack, DROP.seconds);
        // one of the pack again, on the ground on your trail
        expect(pack.perched(3)).toBe(false);
        expect(pack.pouncer()).toBeUndefined();
        expect(pack.chasers()[3]!.at[1]).toBeCloseTo(0);
    });

    it('stands one in your way, facing you, until its fight is over', () => {
        const pack = new Pack();
        pack.start([31, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        const spot: [number, number, number] = [37, 0, 0];
        pack.block(1, spot);
        // it walks in from beyond its spot, never there at once
        wait(pack, 0.2);
        expect(pack.chasers()[1]!.at[0]).toBeGreaterThan(spot[0] + ENTER.back * 0.8);
        wait(pack, (ENTER.back * 1.2) / ENTER.speed + 0.2);
        expect(pack.chasers()[1]!.at).toEqual(spot);
        // toward you, back down the way
        expect(pack.chasers()[1]!.facing[0]).toBeCloseTo(-1);
        // the head is held on it
        expect(pack.pouncer()).toEqual(spot);
        pack.land(1);
        expect(pack.pouncer()).toBeUndefined();
        expect(pack.chasers()[1]!.at[0]).toBeLessThan(31);
    });

    it('never makes one in view: it waits, moving on, until it is out of it, then comes in', () => {
        const pack = new Pack();
        pack.start([31, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        // looking back down the trail: every place on it is in view
        pack.watch([31, 1, 0], [0, 1, 0]);
        pack.spawn(2);
        wait(pack, 0.5);
        expect(pack.chasers()[2]).toBeUndefined();
        // looking ahead, where it is not: it is shown, and from there only ever moves
        pack.watch([31, 1, 0], [100, 1, 0]);
        const shown = pack.chasers()[2]!;
        expect(shown.at[0]).toBeLessThan(31);
        pack.watch([31, 1, 0], [0, 1, 0]);
        expect(pack.chasers()[2]).toBeDefined();
    });

    it('never has one jump: each frame it moves no further than it can run', () => {
        const pack = new Pack();
        pack.start([31, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        pack.watch([31, 1, 0], [100, 1, 0]);
        pack.block(1, [37, 0, 0]);
        let last: Vec3Tuple | undefined;
        for (let t = 0; t < 8; t += 1 / 30) {
            pack.step(1 / 30);
            const now = pack.chasers()[1]?.at;
            if (now && last) expect(Math.hypot(now[0] - last[0], now[2] - last[2])).toBeLessThan(1.5);
            last = now ?? last;
        }
        // ahead in view, it set out beyond the fog and has walked all the way in
        expect(last?.[0]).toBeCloseTo(37, 0);
    });

    it('slides one back and forth behind you, into reach and out, never stopped by a shot', () => {
        const pack = new Pack();
        pack.start([31, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        pack.slide(1);
        const gaps: number[] = [];
        for (let t = 0; t < SLIDER.period; t += 0.1) {
            pack.step(0.1);
            pack.stop(1);
            gaps.push(31 - pack.chasers()[1]!.at[0]);
        }
        expect(Math.min(...gaps)).toBeLessThan(SLIDER.reach);
        expect(Math.max(...gaps)).toBeGreaterThan(SLIDER.far - 1);
        expect(slideInReach(SLIDER.period / 2)).toBe(true);
        expect(slideInReach(0)).toBe(false);
    });
});
