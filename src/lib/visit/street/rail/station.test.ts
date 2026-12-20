import { describe, expect, it } from 'vitest';
import { Material } from '#lib/engine/voxels/town';
import {
    BORE,
    CAR,
    LOOK_BACK,
    SLIDE,
    CAR_PHASES,
    DOORS,
    departAt,
    FLOOR,
    GATES,
    HALF,
    inBore,
    LAMP_EVERY,
    LINE,
    PAVED,
    PLATFORM,
    RAIL,
    RIDE,
    RIDE_SECONDS,
    rideAt,
    STAIRS,
    STAIRS_FOOT,
    STEPS,
    STOP,
    streetBlocks,
    TRAIN,
    TRAIN_DECK,
    TRAIN_FLOOR,
    TrainRun,
    tunnelLightAt,
    WRECK,
    WRECKED,
    wreckAt,
    YOUR_DOOR,
    OFF_CAR,
    slideAt
} from '#lib/visit/street/street';
import { ridingAt, standAt, STREET_WAY } from '#lib/visit/street/buildings/stands';

const blocks = streetBlocks();
const made = (m: number) => blocks.filter((b) => b.material === m);

describe('the ride in', () => {
    it('starts out past the calm city, keeps coming, and stops with your door over the street', () => {
        expect(rideAt(0)).toBe(RIDE.from);
        // the whole train out in the open at the start, past the tunnel
        expect(rideAt(0) - (TRAIN.car * TRAIN.cars) / 2).toBeGreaterThan(LINE.tunnel);
        let last = Infinity;
        for (let t = 0; t <= RIDE_SECONDS + 1; t += 0.25) {
            const at = rideAt(t);
            expect(at).toBeLessThanOrEqual(last);
            last = at;
        }
        expect(rideAt(RIDE_SECONDS)).toBeCloseTo(STOP, 5);
        expect(YOUR_DOOR + STOP).toBeCloseTo(0, 5);
        // it brakes: slower at the end than on the way
        const pace = (t: number) => rideAt(t) - rideAt(t + 0.1);
        expect(pace(RIDE_SECONDS - 0.5)).toBeLessThan(pace(1) / 3);
    });

    it('carries your eyes with the train, and leaves you at its door where the way begins', () => {
        const end = ridingAt(RIDE_SECONDS).position;
        const still = standAt('carriage').position;
        for (let i = 0; i < 3; i++) expect(end[i]).toBeCloseTo(still[i], 3);
        const start = ridingAt(0).position;
        expect(Math.hypot(start[0] - end[0], start[2] - end[2])).toBeCloseTo(RIDE.from - STOP, 3);
        expect(STREET_WAY.distanceTo('carriage')).toBe(0);
    });

    it('pulls out once you have left it, gathering pace, and is gone into the tunnel', () => {
        expect(departAt(0)).toBe(STOP);
        expect(departAt(1)).toBe(STOP);
        expect(departAt(5)!).toBeLessThan(STOP);
        expect(departAt(60)).toBeUndefined();
    });

    it('runs beat by beat: in, at the platform with its doors open, away, then by the timetable', () => {
        const run = new TrainRun();
        run.beat('ride');
        run.step(1);
        expect(run.run).toBe('riding');
        expect(run.offset).toBeCloseTo(rideAt(1));
        run.beat('platform');
        run.step(2);
        expect([run.run, run.offset, run.doors]).toEqual(['standing', STOP, 1]);
        run.beat('roam');
        run.step(0.4);
        expect(run.run).toBe('departing');
        expect(run.doors).toBeCloseTo(0.5);
        for (let t = 0; t < 30; t += 0.1) run.step(0.1);
        expect(run.run).toBe('running');
        // skipped off the ride: it is simply gone
        const skipped = new TrainRun();
        skipped.beat('ride');
        skipped.step(3);
        skipped.beat('roam');
        expect(skipped.run).toBe('running');
    });
});

describe('the station', () => {
    it('bridges the street a storey up, its platform level with the train’s floor', () => {
        expect(PLATFORM.top).toBe(TRAIN_DECK);
        expect(PLATFORM.s1).toBe(RAIL.s - TRAIN.half);
        const platform = blocks.filter(
            (b) => b.material === Material.Stone && b.at[1] < PLATFORM.top && b.at[1] > PLATFORM.top - 1.5 && b.at[2] > PLATFORM.s0 && b.at[2] < PLATFORM.s1
        );
        expect(platform.length).toBeGreaterThan(100);
        expect(Math.max(...platform.map((b) => Math.abs(b.at[0])))).toBeLessThan(HALF);
    });

    it('has stairs down the left pavement from the platform to the street, a step at a time', () => {
        const stone = made(Material.Stone);
        const middle = (STAIRS.u0 + STAIRS.u1) / 2;
        // a tread at every step, each lower the further down toward the shut end it is
        for (let k = 0; k < STEPS; k++) {
            const y = PLATFORM.top - (k + 0.5) * STAIRS.rise;
            const s = PLATFORM.s0 - (k + 0.5) * STAIRS.run;
            const tread = stone.some((b) => Math.abs(b.at[0] - middle) < 1.5 && Math.abs(b.at[1] - y) < STAIRS.rise && Math.abs(b.at[2] - s) < STAIRS.run);
            expect(tread, `step ${k}`).toBe(true);
        }
        expect(STAIRS_FOOT).toBeGreaterThan(-18);
        expect(PLATFORM.top - STEPS * STAIRS.rise).toBeLessThanOrEqual(PAVED);
    });

    it('has ticket gates to go through on the way down, a way between each', () => {
        const units = made(Material.Metal).filter((b) => Math.abs(b.at[2] - GATES.s) < 1.5 && b.at[1] > PLATFORM.top && b.at[1] < PLATFORM.top + 2.5);
        expect(units.length).toBeGreaterThan(10);
        const gates = standAt('gates').position;
        expect(gates[1]).toBeGreaterThan(PLATFORM.top);
    });

    it('runs the line through the buildings in a lined tunnel, lamps along it, nothing in its bore', () => {
        const inside = blocks.filter((b) => {
            // in the tunnels: out in the open, the posts for the wires stand beside it
            if (!inBore(b.at[0], b.at[1], b.at[2]) || Math.abs(b.at[0]) > LINE.tunnel) return false;
            return Math.abs(b.at[2] - RAIL.s) < BORE.half - 1 && b.at[1] > RAIL.y + 2 && b.at[1] < BORE.high - 1;
        });
        const train = [Material.Train, Material.TrainLit, Material.TrainDoor, Material.TrainSeat, Material.TrainTrim, Material.TrainStripe, Material.TrainDark];
        expect(inside.every((b) => (train as number[]).includes(b.material))).toBe(true);
        const lamps = made(Material.Cool).filter((b) => Math.abs(b.at[2] - RAIL.s) > BORE.half - 1 && Math.abs(b.at[0]) > HALF);
        expect(lamps.length).toBeGreaterThan(10);
    });

    it('builds the train at a person’s scale: room to stand, a floor to stand on, doors and windows', () => {
        expect(TRAIN.high).toBeGreaterThan(6.4 + 3);
        expect(made(Material.TrainDoor).length).toBeGreaterThan(100);
        expect(made(Material.TrainSeat).length).toBeGreaterThan(100);
        // open windows at eye height, along the side
        const eye = TRAIN_DECK + 6.4;
        const side = blocks.filter((b) => Math.abs(b.at[2] - (RAIL.s - TRAIN.half + 0.375)) < 0.2 && Math.abs(b.at[1] - eye) < 0.4 && Math.abs(b.at[0]) < 40);
        expect(side.length).toBeLessThan(80 / 0.75 / 2);
        expect(FLOOR).toBeLessThan(TRAIN_DECK);
    });
});

describe('the wreck in the chase', () => {
    it('comes in braking, stops, then its front car comes down, slowly then fast', () => {
        expect(wreckAt(0).offset).toBeCloseTo(WRECK.from);
        expect(wreckAt(WRECK.arrive).offset).toBeCloseTo(WRECK.offset);
        expect(wreckAt(WRECK.arrive).angle).toBe(0);
        const half = wreckAt(WRECK.arrive + WRECK.fall / 2).angle;
        expect(half).toBeGreaterThan(0);
        expect(half).toBeLessThan(WRECK.angle / 2);
        expect(wreckAt(WRECKED + 5).angle).toBeCloseTo(WRECK.angle);
        // down, its nose is on the ground
        expect(TRAIN_FLOOR - TRAIN.car * Math.sin(WRECK.angle)).toBeCloseTo(FLOOR);
        // it stops with its second car over the street, a door at the platform
        const doors = DOORS.map((d) => d + WRECK.offset);
        expect(doors.some((d) => Math.abs(d) < HALF - 2)).toBe(true);
    });

    it('hangs there in leg 6 until its roof breaks under you, then slides back into the pit; a world built later finds it gone', () => {
        const run = new TrainRun();
        run.beat('chase3');
        expect(run.tilt).toBe(0);
        run.beat('chase6');
        run.step(0.1);
        expect(run.run).toBe('wrecking');
        expect(run.doors).toBe(0);
        for (let t = 0; t < WRECKED + 1; t += 0.1) run.step(0.1);
        expect(run.tilt).toBeCloseTo(WRECK.angle);
        expect(run.offset).toBeCloseTo(WRECK.offset);
        expect(run.doors).toBe(1);
        // it hangs there, still, till you land on it
        for (let t = 0; t < 5; t += 0.1) run.step(0.1);
        expect(run.slid).toEqual([0, 0]);
        run.board();
        run.step(1);
        // sliding back along itself, down and away from the end it hung from, tipping further
        const [du, dy] = run.slid;
        expect(du).toBeLessThan(0);
        expect(dy).toBeLessThan(0);
        expect(Math.atan2(-dy, -du)).toBeCloseTo(run.tilt, 6);
        expect(run.tilt).toBeGreaterThan(WRECK.angle);
        // faster and faster: by the time you leap off it, a gap you can leap
        const gap = Math.hypot(...slideAt(1.6).by);
        expect(gap).toBeGreaterThan(3);
        expect(gap).toBeLessThan(OFF_CAR.land + OFF_CAR.back);
        expect(Math.hypot(...slideAt(6).by)).toBeGreaterThan(100);
        // over the edge and into the safehouse: it runs again by the timetable
        const after = new TrainRun();
        after.beat('through');
        after.beat('safe');
        expect(after.run).toBe('running');
        expect(after.tilt).toBe(0);
        expect(after.slid).toEqual([0, 0]);
        // a fresh visit: it runs again, and rides you in
        run.beat('ride');
        expect(run.run).toBe('riding');
        expect(run.tilt).toBe(0);
        // a world built later finds it long gone; one left by another way lets it go as you leave
        const late = new TrainRun();
        late.beat('chase7');
        expect(late.slid[1]).toBeLessThan(-1000);
        const other = new TrainRun();
        other.beat('chase6');
        other.step(5);
        other.beat('chase7');
        expect(other.broke).toBe(0);
    });
});

describe('the ride in, from far off', () => {
    it('starts far out across the country, comes in really fast, and brakes in the tunnel to stop at the platform', () => {
        expect(rideAt(0) - STOP).toBeGreaterThan(1000);
        // at full speed: a second's run
        expect(rideAt(1) - rideAt(2)).toBeGreaterThan(60);
        expect(rideAt(RIDE_SECONDS)).toBeCloseTo(STOP);
        // still at speed as it goes into the tunnel; slowing only inside it
        const into = Array.from({ length: 400 }, (_, i) => (i / 400) * RIDE_SECONDS).find((t) => rideAt(t) - STOP < LINE.tunnel)!;
        expect(rideAt(into - 0.1) - rideAt(into)).toBeGreaterThan(4);
        // long enough to see the city built, short enough to sit through (the owner: about 35 s)
        expect(RIDE_SECONDS).toBeGreaterThan(32);
        expect(RIDE_SECONDS).toBeLessThan(38);
    });

    it('goes dark in the tunnel but for each lamp flashing by, some stuttering; nothing of it out in the open', () => {
        const at = (u: number) => STOP + (u - (YOUR_DOOR + STOP + 2.5));
        expect(tunnelLightAt(at(LINE.tunnel + 20), 0)).toBeUndefined();
        expect(tunnelLightAt(at(0), 0)).toBeUndefined();
        // at a lamp, lit; between lamps, dark
        expect(tunnelLightAt(at(LAMP_EVERY * 4), 0.5)).toBeGreaterThan(0);
        expect(tunnelLightAt(at(LAMP_EVERY * 4 + LAMP_EVERY / 2), 0.5)).toBe(0);
        const lit = Array.from({ length: 11 }, (_, k) => k + 1).map((k) => [0, 0.01, 0.02, 0.03, 0.05, 0.08].map((t) => tunnelLightAt(at(LAMP_EVERY * k), t)!));
        // a few of the lamps stutter as a dying tube does; most hold
        expect(lit.some((times) => new Set(times).size > 1)).toBe(true);
        expect(lit.filter((times) => new Set(times).size === 1).length).toBeGreaterThan(lit.length / 2);
    });
});

describe('the wreck in its order', () => {
    it('falls, takes you on its roof, has one leap on, gives way, then is climbed, never out of order', () => {
        const run = new TrainRun();
        run.beat('chase6');
        const seen: (string | undefined)[] = [];
        for (let t = 0; t < 12; t += 0.05) {
            run.step(0.05);
            // you drop through its roof once the one that follows has leapt on
            if (run.phase === 'monster' && t > WRECKED + CAR.landing + 1) run.board();
            if (seen.at(-1) !== run.phase) seen.push(run.phase);
        }
        expect(seen).toEqual([...CAR_PHASES]);
        expect(new TrainRun().phase).toBeUndefined();
    });
});

describe('the car sliding back, and being left', () => {
    it('judders as it goes yet never jumps, and its slide only speeds up', () => {
        let last = slideAt(0.01).by[0];
        for (let t = 0.02; t < SLIDE.free; t += 1 / 60) {
            const now = slideAt(t).by[0];
            expect(Math.abs(now - last)).toBeLessThan(0.5);
            last = now;
        }
        // over a second the slide has gone further than over the one before it
        expect(Math.abs(slideAt(2).by[0] - slideAt(1).by[0])).toBeGreaterThan(Math.abs(slideAt(1).by[0] - slideAt(0).by[0]));
        // and it does not run backward
        for (let t = 0.5; t < SLIDE.free; t += 0.5) expect(slideAt(t + 0.5).by[0]).toBeLessThan(slideAt(t).by[0] + 0.4);
    });

    it('is looked back at only once left after it has given way', () => {
        const run = new TrainRun();
        run.beat('chase6');
        run.leave();
        expect(run.left).toBeUndefined();
        run.board();
        run.leave();
        run.step(1);
        expect(run.left).toBeCloseTo(1);
        expect(LOOK_BACK).toBeGreaterThan(1);
    });
});
