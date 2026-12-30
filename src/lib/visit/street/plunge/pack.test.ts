import { describe, expect, it } from 'vitest';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { CHARGE, CLIMB, DROP, ENCOUNTER, ENTER, leapOf, Pack, PACK, POUNCE, POUNCE_SECONDS, pressed, RUSH, THROWN } from './pack';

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
        pack.start([80, 0, 0], [0, 0, 0]);
        expect(first(pack)[0]).toBeCloseTo(80 - PACK.start);
        wait(pack, 2);
        expect(first(pack)[0]).toBeCloseTo(80 - PACK.near);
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
        for (const pack of [taken, held]) pack.start([51, 0, 0], [0, 0, 0]);
        taken.take();
        held.hold();
        wait(taken, 1);
        wait(held, 1);
        expect(first(taken)[0]).toBeCloseTo(51 - PACK.on);
        expect(first(held)[0]).toBeCloseTo(51 - PACK.held);
    });

    it('starts again where you are put, rather than crossing to it', () => {
        const pack = new Pack();
        pack.start([51, 0, 0], [0, 0, 0]);
        const there: Vec3Tuple = [500, 0, 500];
        pack.see(there);
        expect(pack.head()).toBeUndefined();
        expect(pack.chasers().every((c) => c === undefined)).toBe(true);
    });

    it('pounces: crouches, leaps up and at you, and comes down just short of your feet', () => {
        const pack = new Pack();
        pack.start([51, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        const before = pack.chasers()[0]!.at;
        pack.pounce(0);
        wait(pack, POUNCE.crouch * 0.9);
        expect(pack.chasers()[0]!.at[0]).toBeCloseTo(before[0], 0);
        wait(pack, POUNCE.flight / 2);
        const mid = pack.chasers()[0]!.at;
        expect(mid[1]).toBeGreaterThan(POUNCE.high * 0.5);
        // low enough that the head and the shot are not drawn up into the sky for it
        expect(POUNCE.high).toBeLessThanOrEqual(2);
        expect(mid[0]).toBeGreaterThan(before[0] + 1);
        expect(pack.pouncer()).toEqual(mid);
        expect(pack.chasers()[0]!.glitch).toBeGreaterThanOrEqual(POUNCE.torn);
        wait(pack, POUNCE.flight / 2 + 0.1);
        const down = pack.chasers()[0]!.at;
        expect(51 - down[0]).toBeCloseTo(POUNCE.short, 0);
        expect(down[1]).toBeCloseTo(0, 1);
        expect(leapOf(POUNCE_SECONDS)).toBeCloseTo(1);
        // over: back among the rest, never torn into being
        pack.land(0);
        expect(pack.pouncer()).toBeUndefined();
        expect(pack.chasers()[0]!.glitch).toBe(0);
    });

    it('charges out of the way ahead when told to: set out in the haze before you, closing, tentacles whipping, never nearer than clear', () => {
        for (const kind of ['pounce', 'rush'] as const) {
            const pack = new Pack();
            pack.start([0, 0, 0]);
            run(pack, 1, 60);
            if (kind === 'pounce') pack.pounce(0, CHARGE.from);
            else pack.rush(0, CHARGE.from);
            let nearest = Infinity;
            let whipped = 0;
            const at = (t: number) => {
                wait(pack, t);
                const c = pack.chasers()[0]!;
                nearest = Math.min(nearest, Math.abs(c.at[0] - 60));
                whipped = Math.max(whipped, c.whip ?? 0);
                return c.at[0] - 60;
            };
            expect(at(0.01)).toBeGreaterThan(CHARGE.from - 2);
            const seconds = kind === 'pounce' ? POUNCE_SECONDS : RUSH.close;
            const mid = at(seconds / 2);
            expect(mid).toBeLessThan(CHARGE.from - 5);
            expect(mid).toBeGreaterThan(ENCOUNTER.clear);
            at(seconds);
            expect(nearest).toBeGreaterThanOrEqual(ENCOUNTER.clear - 1e-6);
            expect(whipped).toBeGreaterThan(0.9);
        }
    });

    it('charges out of the street behind you when told to a negative distance: the first fight, between you and the mouth', () => {
        for (const kind of ['pounce', 'rush'] as const) {
            const pack = new Pack();
            pack.start([0, 0, 0]);
            run(pack, 1, 60);
            if (kind === 'pounce') pack.pounce(0, -CHARGE.behind);
            else pack.rush(0, -CHARGE.behind);
            wait(pack, 0.01);
            expect(pack.chasers()[0]!.at[0]).toBeLessThan(60 - CHARGE.behind + 2);
            wait(pack, kind === 'pounce' ? POUNCE_SECONDS : RUSH.close);
            expect(60 - pack.chasers()[0]!.at[0]).toBeGreaterThanOrEqual(ENCOUNTER.clear - 1e-6);
        }
    });

    it('stops a pouncer where it was hit, in the air, as it goes', () => {
        const pack = new Pack();
        pack.start([51, 0, 0], [0, 0, 0]);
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
        pack.start([51, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        pack.rush(1);
        wait(pack, RUSH.close + 0.5);
        const close = pack.chasers()[1]!.at;
        expect(Math.hypot(51 - close[0], close[2])).toBeCloseTo(RUSH.reach, 0);
        pack.throw(1);
        wait(pack, THROWN.seconds + 0.1);
        const thrown = pack.chasers()[1]!.at;
        expect(51 - thrown[0]).toBeGreaterThan(RUSH.reach + THROWN.far * 0.8);
        expect(pack.chasers()[1]!.glitch).toBe(1);
    });

    it('comes at you several at once in an ambush', () => {
        const pack = new Pack();
        pack.start([51, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        pack.pounce(0);
        pack.rush(1);
        wait(pack, RUSH.close + 0.1);
        const [a, b] = [pack.chasers()[0]!.at, pack.chasers()[1]!.at];
        expect(a[1]).toBeGreaterThan(0.5);
        expect(51 - b[0]).toBeLessThan(RUSH.reach + 0.5);
    });

    it('presses harder the further the chase goes: nearer, faster, torn', () => {
        expect(pressed(0)).toEqual({ near: PACK.near, speed: PACK.speed, torn: 0 });
        expect(pressed(1)).toEqual({ near: PACK.closest, speed: PACK.fastest, torn: PACK.torn });
        const near = (pressure: number) => {
            const pack = new Pack();
            pack.press(pressure);
            pack.start([51, 0, 0], [0, 0, 0]);
            wait(pack, 3);
            return 51 - first(pack)[0];
        };
        expect(near(0)).toBeCloseTo(PACK.near);
        expect(near(1)).toBeCloseTo(PACK.closest);
        const torn = new Pack();
        torn.press(1);
        torn.start([51, 0, 0], [0, 0, 0]);
        // (each comes into being as it is first seen)
        torn.chasers();
        wait(torn, 3);
        expect(torn.chasers()[0]!.glitch).toBeCloseTo(PACK.torn);
    });

    it('keeps one waiting on a ledge, and drops it in among the rest behind you', () => {
        const pack = new Pack();
        pack.start([100, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        const ledge: [number, number, number] = [80, 9, 3];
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
        pack.start([51, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        const spot: [number, number, number] = [65, 0, 0];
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
        expect(pack.chasers()[1]!.at[0]).toBeLessThan(51);
    });

    it('never makes one in view: it waits, moving on, until it is out of it, then comes in', () => {
        const pack = new Pack();
        pack.start([51, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        // looking back down the trail: every place on it is in view
        pack.watch([51, 1, 0], [0, 1, 0]);
        pack.spawn(1);
        wait(pack, 0.5);
        expect(pack.chasers()[1]).toBeUndefined();
        // looking ahead, where it is not: it is shown, and from there only ever moves
        pack.watch([51, 1, 0], [100, 1, 0]);
        const shown = pack.chasers()[1]!;
        expect(shown.at[0]).toBeLessThan(51);
        pack.watch([51, 1, 0], [0, 1, 0]);
        expect(pack.chasers()[1]).toBeDefined();
    });

    it('never has one jump: each frame it moves no further than it can run', () => {
        const pack = new Pack();
        pack.start([51, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        pack.watch([51, 1, 0], [100, 1, 0]);
        pack.block(1, [65, 0, 0]);
        let last: Vec3Tuple | undefined;
        for (let t = 0; t < 8; t += 1 / 30) {
            pack.step(1 / 30);
            const now = pack.chasers()[1]?.at;
            if (now && last) expect(Math.hypot(now[0] - last[0], now[2] - last[2])).toBeLessThan(1.5);
            last = now ?? last;
        }
        // ahead in view, it set out beyond the fog and has walked all the way in
        expect(last?.[0]).toBeCloseTo(65, 0);
    });

    it('climbs one up behind you, from below, to your reach, and a shot stops it where it was hit', () => {
        const pack = new Pack();
        pack.start([51, 0, 0], [0, 0, 0]);
        wait(pack, 2);
        pack.climb(1);
        const heights: number[] = [];
        for (let t = 0; t < CLIMB.seconds + 0.5; t += 0.1) {
            pack.step(0.1);
            heights.push(pack.chasers()[1]!.at[1]);
        }
        expect(heights[0]).toBeLessThan(0);
        expect(heights.at(-1)).toBeCloseTo(0);
        expect(heights.every((h, i) => i === 0 || h >= heights[i - 1] - 1e-9)).toBe(true);
        pack.stop(1);
        const hung = pack.chasers()[1]!.at;
        pack.step(1);
        expect(pack.chasers()[1]!.at).toEqual(hung);
    });
});

describe('riding the wrecked car', () => {
    it('puts one where the car is told, even right beside you, and lets it go back among the rest', () => {
        const pack = new Pack();
        pack.start([80, 0, 0], [0, 0, 0]);
        wait(pack, 3);
        // nearer than the clear: a rider is carried, not pushed from you
        pack.ride(2, [79, 5, 1]);
        pack.step(0.1);
        expect(pack.chasers()[2]).toMatchObject({ at: [79, 5, 1], carried: true });
        pack.ride(2, [60, -40, 0]);
        expect(pack.chasers()[2]!.at).toEqual([60, -40, 0]);
        pack.land(2);
        pack.step(0.1);
        expect(pack.chasers()[2]?.carried).toBeUndefined();
    });

    it('stands one in the aisle ahead of you, in your way, never nearer than the clear', () => {
        const pack = new Pack();
        pack.start([80, 0, 0], [0, 0, 0]);
        wait(pack, 3);
        pack.stand(1, 14);
        for (let t = 0; t < 6; t += 0.1) {
            pack.step(0.1);
            pack.chasers();
        }
        const at = pack.chasers()[1]!.at;
        expect(Math.hypot(at[0] - 80, at[2])).toBeCloseTo(14, 0);
        expect(Math.hypot(at[0] - 80, at[2])).toBeGreaterThanOrEqual(ENCOUNTER.clear);
        // before anywhere has been run there is nowhere to stand
        const none = new Pack();
        none.stand(1, 14);
        expect(none.chasers()[1]).toBeUndefined();
    });
});

describe('the distance kept', () => {
    it('lets nobody of the pack, a pounce, a rush or a climber nearer than ENCOUNTER.clear, however it is thrown at you', () => {
        for (const act of ['pounce', 'rush', 'climb'] as const) {
            const pack = new Pack();
            pack.start([80, 0, 0], [0, 0, 0]);
            wait(pack, 3);
            pack[act](1);
            for (let t = 0; t < 8; t += 0.05) {
                pack.step(0.05);
                for (const chaser of pack.chasers()) {
                    if (!chaser) continue;
                    expect(Math.hypot(chaser.at[0] - 80, chaser.at[2]), act).toBeGreaterThanOrEqual(ENCOUNTER.clear - 1e-6);
                }
            }
        }
    });

    it('is the one number the fights are built on', () => {
        expect(POUNCE.short).toBe(ENCOUNTER.clear);
        expect(RUSH.reach).toBe(ENCOUNTER.clear);
        expect(CLIMB.short).toBeGreaterThan(ENCOUNTER.clear);
        expect(PACK.closest).toBeGreaterThan(ENCOUNTER.clear);
    });
});

describe('few up close, many from afar', () => {
    it('never has more than PACK.few inside PACK.crowd of you, at any pressure and round corners, and more beyond it as pressure rises', () => {
        for (const pressure of [0, 0.5, 1]) {
            const pack = new Pack();
            pack.start([0, 0, 0]);
            pack.press(pressure);
            for (let z = 1; z <= 60; z++) pack.see([0, 0, z]);
            for (let x = 1; x <= 60; x++) pack.see([x, 0, 60]);
            for (let z = 61; z <= 120; z++) pack.see([60, 0, z]);
            const you: Vec3Tuple = [60, 0, 120];
            for (let t = 0; t < 12; t += 0.1) pack.step(0.1);
            const made = pack.chasers().filter((c) => !!c);
            const near = made.filter((c) => Math.hypot(c!.at[0] - you[0], c!.at[2] - you[2]) < PACK.crowd);
            expect(near.length, `pressure ${pressure}`).toBeLessThanOrEqual(PACK.few);
            expect(made.length - near.length).toBeGreaterThan(3);
        }
    });
});

describe('none of them stands in another (plan 07)', () => {
    it('keeps every body at least PACK.body from every other, with a fight on, a charge from behind, and one on its ledge', () => {
        const pack = new Pack();
        pack.start([0, 0, 0]);
        run(pack, 1, 120);
        wait(pack, 3);
        pack.pounce(1, -CHARGE.behind);
        pack.rush(2, CHARGE.from);
        pack.perch(3, [100, 8, 3]);
        for (const t of [0, 0.5, 1.5, 3, 5]) {
            wait(pack, t === 0 ? 0 : 0.5);
            const bodies = pack.chasers().filter((c) => c !== undefined);
            for (let i = 0; i < bodies.length; i++)
                for (let j = i + 1; j < bodies.length; j++) {
                    const [a, b] = [bodies[i].at, bodies[j].at];
                    // (those the perch and `kept` place are held by something else, never by two at once)
                    expect(Math.hypot(a[0] - b[0], a[2] - b[2]), `t ${t}: ${i} and ${j}`).toBeGreaterThanOrEqual(PACK.body - 0.5);
                }
        }
    });
});

describe('the pack when one is killed', () => {
    const leaping = () => {
        const pack = new Pack();
        pack.start([200, 0, 0], [0, 0, 0]);
        let x = 200;
        const step = () => {
            x -= 32 / 60;
            pack.see([x, 0, 0]);
            pack.step(1 / 60);
        };
        for (let i = 0; i < 120; i++) step();
        pack.pounce(0);
        for (let i = 0; i < 60; i++) step();
        return { pack, step };
    };

    it('hangs where it was hit in the world, not carried along as you run on', () => {
        const { pack, step } = leaping();
        const before = pack.chasers()[0]!.at;
        pack.stop(0);
        pack.push();
        for (let i = 0; i < 60; i++) step();
        const after = pack.chasers()[0]!.at;
        expect(after[0]).toBeCloseTo(before[0], 1);
        expect(after[1]).toBeCloseTo(before[1], 1);
    });

    it('lets the rest fall back over a moment, never in one frame', () => {
        const { pack, step } = leaping();
        const [a, b] = [pack.head()![0], 0];
        pack.push();
        step();
        const jump = Math.abs(pack.head()![0] - a) - 32 / 60;
        expect(jump).toBeLessThan(PACK.knock / 4);
        void b;
    });
});
