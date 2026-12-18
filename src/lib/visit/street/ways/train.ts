/**
 * The train on the elevated line: a Tokyo commuter train, two cars of silver with the line's
 * green on its doors and stripe, a dark cab face with its lamps and destination board, bogies,
 * and gear and a pantograph on the roof; long benches, racks, straps and poles inside, and a
 * screen over each door. It is the train you arrive on (`rideAt`: in from far off, through the
 * tunnel, braking into the station), it leaves once you are down on the street (`departAt`), and
 * after that it comes by now and then (`trainAt`, 40 to 60 seconds apart). Its cubes are built
 * once, centred on the street; the shader carries them along the line. Pure.
 */
import { Blocks, Material, type MaterialId } from '#lib/engine/voxels/town';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { FINE, FLOOR, HALF, LINE, RAIL, WIDER } from '#lib/visit/street/layout';

/**
 * Its measures: cars, how long, wide and high (a person's eyes stand well inside), where its
 * doors are along each car, how fast it goes by, and how long between one and the next.
 */
export const TRAIN = {
    cars: 2,
    car: 48,
    gap: 1.5,
    half: 5.25,
    high: 13.5,
    doors: [6, 18, 30, 42],
    door: 3.75,
    speed: 48,
    every: [14, 22],
    first: 14
} as const;

/** The train's length, end to end. */
export const TRAIN_LENGTH = TRAIN.cars * TRAIN.car + (TRAIN.cars - 1) * TRAIN.gap;

/** Its floor, and the top of it (what feet stand on inside). */
export const TRAIN_FLOOR = RAIL.y + 1.5;
export const TRAIN_DECK = TRAIN_FLOOR + FINE;

/** The side of the platform: the near side, toward the street's shut end. */
const PLATFORM_SIDE = RAIL.s - TRAIN.half;

/** Where along it (from its middle) each door is: car by car, front (`-u`) first. */
export const DOORS: readonly number[] = Array.from({ length: TRAIN.cars }, (_, c) => TRAIN.doors.map((d) => -TRAIN_LENGTH / 2 + c * (TRAIN.car + TRAIN.gap) + d)).flat();

/**
 * The door you stand by on the way in: the second car's first, which stops over the street. The
 * car ahead of you is seen out of your window as the line bends.
 */
export const YOUR_DOOR = DOORS[TRAIN.doors.length];

/** How far it is carried from where it was built when it stands at the station: your door over the street. */
export const STOP = -YOUR_DOOR;

/**
 * The ride in: where it starts (far out across the country), how fast it comes (really fast),
 * and how far it brakes (through the tunnel, stopping at the platform as it comes out).
 */
export const RIDE = { from: LINE.start - 30, pace: 70, brake: 155 } as const;

const RIDE_CRUISE = (RIDE.from - STOP - RIDE.brake) / RIDE.pace;
/** When the brakes go on, seconds into the ride. */
export const RIDE_BRAKES = RIDE_CRUISE;
/** How long the ride takes, from the start of the visit's train to standing at the platform. */
export const RIDE_SECONDS = RIDE_CRUISE + (2 * RIDE.brake) / RIDE.pace;

/** Where the train is `t` seconds into the ride in, as how far it is carried along the line. */
export const rideAt = (t: number): number => {
    if (t <= RIDE_CRUISE) return RIDE.from - RIDE.pace * Math.max(0, t);
    const into = Math.min(t - RIDE_CRUISE, (2 * RIDE.brake) / RIDE.pace);
    return RIDE.from - RIDE.pace * RIDE_CRUISE - (RIDE.pace * into - (RIDE.pace ** 2 * into ** 2) / (4 * RIDE.brake));
};

/**
 * How the car rocks: how far it sways to a side and bucks up and down, in units, and how long
 * from one rail joint to the next (as they are heard, `kit/audio/train.ts`).
 */
export const ROCK = {
    side: 0.22,
    up: 0.09,
    joint: 1.15,
    first: 0.6,
    judder: 0.07,
    dive: 0.16
} as const;

/** How you are thrown about `t` seconds into the ride: as much as it has speed, still once stood. */
export const rockAt = (t: number): { side: number; up: number } => {
    const speed = (rideAt(t) - rideAt(t + 0.05)) / (0.05 * RIDE.pace);
    const since = (((t - ROCK.first) % ROCK.joint) + ROCK.joint) % ROCK.joint;
    // over a joint: a knock, rung out before the next
    const knock = Math.exp(-since * 9) * Math.sin(since * 38);
    // braking: the car shudders on the grinding wheels, more as it bites, and the nose dips as it
    // slows hard, easing level as it stands
    const braked = Math.min(1, Math.max(0, (t - RIDE_CRUISE) / ((2 * RIDE.brake) / RIDE.pace)));
    const bite = Math.min(1, braked * 5) * Math.min(1, speed * 5);
    const shudder = 0.6 * Math.sin(t * 41) + 0.4 * Math.sin(t * 67 + 2);
    const dive = ROCK.dive * Math.sin(Math.PI * braked ** 1.5);
    return {
        side: speed * ROCK.side * (0.7 * Math.sin(t * 2.1) + 0.3 * Math.sin(t * 3.7 + 1)) + bite * ROCK.judder * Math.sin(t * 59 + 1),
        up: speed * ROCK.up * (0.35 * Math.sin(t * 5.3) + knock) + bite * ROCK.judder * shudder - dive
    };
};

/** The doors close behind you, then it pulls out: how long the doors take, and how it gathers pace. */
export const DEPART = { doors: 1.2, pull: 3 } as const;

/** Where it is `t` seconds after you have left it, or nothing once it is gone into the tunnel. */
export const departAt = (t: number): number | undefined => {
    const going = Math.max(0, t - DEPART.doors);
    const at = STOP - (DEPART.pull * going * going) / 2;
    return at < -(LINE.behind + TRAIN_LENGTH) ? undefined : at;
};

/** How far either side it is carried past the street on a pass: out into the tunnels. */
const TRAIN_REACH = LINE.behind;

/**
 * Where the train is `t` seconds after it last left, as how far it is carried along the line, or
 * nothing between trains. Each pass is seeded by its number, so it is the same for the same moment.
 */
export const trainAt = (t: number): number | undefined => {
    const span = 2 * (TRAIN_REACH + TRAIN_LENGTH / 2);
    const crossing = span / TRAIN.speed;
    let start = TRAIN.first;
    for (let n = 0; start <= t; n++) {
        if (t < start + crossing) {
            const way = n % 2 ? -1 : 1;
            return way * ((t - start) * TRAIN.speed - span / 2);
        }
        const h = Math.sin(n * 91.7 + 3.1) * 43758.5;
        start += crossing + TRAIN.every[0] + (h - Math.floor(h)) * (TRAIN.every[1] - TRAIN.every[0]);
    }
    return undefined;
};

/** A passing train is heard once it is this near the street. */
export const PASS_HEARD = 130;

/** Whether a train going by has just come near enough to hear: where it was, and is now. */
export const passBegins = (before: number | undefined, now: number | undefined) => now !== undefined && Math.abs(now) < PASS_HEARD && !(Math.abs(before ?? Infinity) < PASS_HEARD);

/** Where you stand inside on the way in, by your door, as the train stands at the station (feet, `[u, y, s]`). */
export const CARRIAGE: Vec3Tuple = [YOUR_DOOR + STOP + 2.5, TRAIN_DECK + 0.35, RAIL.s - 1.5];

export const inDoor = (u: number) => DOORS.some((d) => Math.abs(u - d) < TRAIN.door / 2);

/**
 * Your own bay: by your door and on ahead of you to the car's end, one wide window with no pier
 * to look round (where you look at the city from).
 */
export const yourBay = (u: number, s: number) => s < RAIL.s && u > YOUR_DOOR - 5.25 && u < YOUR_DOOR + 11;

/**
 * Whether the side `s` is window at `u` along (in the car beginning at `u0`) and `y` up: a band
 * at eye height between the piers, and the upper half of each door. Glass fills it (`glass.ts`).
 */
export const windowAt = (u: number, y: number, s: number, u0: number) =>
    yourBay(u, s) ? y > TRAIN_FLOOR + 3.75 && y < TRAIN_FLOOR + 10.5 : y > TRAIN_FLOOR + 4.5 && y < TRAIN_FLOOR + 9.75 && (inDoor(u) || (u - u0) % 6 > 1.5);

/**
 * Where the front car's roof gives way under you as you land on it (leg 6): `back` units from its
 * back end (the aisle, `half` either side), a ragged patch. Its cubes are laid with their own
 * seed (`BREAK_SEED`), so the shader drops them into the car once it breaks.
 */
export const BREAK = { from: 39.5, to: 44.5, half: 2.6 } as const;
export const BREAK_SEED = 0.97;
const breaksAt = (back: number, s: number) => {
    const b = -back;
    const ragged = 0.6 * Math.sin(b * 3.1 + s * 1.7);
    return b > BREAK.from && b < BREAK.to && Math.abs(s - RAIL.s) < BREAK.half + ragged;
};

/** The train, built centred over the street; the shader carries it along the line. */
export const train = (blocks: Blocks) => {
    const seed = 0.43;
    const put = (u: number, y: number, s: number, m: MaterialId, size = FINE, own = seed) => blocks.add(u, y, s, size, m, own, 0.5);
    const [s0, s1] = [RAIL.s - TRAIN.half, RAIL.s + TRAIN.half];
    const [y0, y1] = [TRAIN_FLOOR, TRAIN_FLOOR + TRAIN.high];
    const top = y1 - FINE / 2;
    for (let c = 0; c < TRAIN.cars; c++) {
        const u0 = -TRAIN_LENGTH / 2 + c * (TRAIN.car + TRAIN.gap);
        const u1 = u0 + TRAIN.car;
        for (let u = u0 + FINE / 2; u < u1; u += FINE) {
            // the sides: silver, the line's green under the windows and over them, the windows open,
            // the doors their own; the top row left off, so the roof's edge is rounded
            for (let y = y0 + FINE / 2; y < y1 - FINE; y += FINE)
                for (const s of [s0 + FINE / 2, s1 - FINE / 2]) {
                    if (windowAt(u, y, s, u0)) {
                        // a door's window has a frame round it; elsewhere glass is open air
                        if (inDoor(u) && !yourBay(u, s) && Math.abs(Math.abs(u - DOORS.find((d) => Math.abs(u - d) < TRAIN.door / 2)!) - TRAIN.door / 2) < FINE)
                            put(u, y, s, Material.TrainDoor);
                        continue;
                    }
                    const band = Math.abs(y - (y0 + 3.4)) < FINE / 2 || Math.abs(y - (y0 + 11.25)) < FINE / 2;
                    const door = inDoor(u) && y < y0 + 10.5;
                    put(u, y, s, door ? Material.TrainDoor : band ? Material.TrainStripe : Material.Train);
                }
            // the floor and the roof, a strip of light down the middle of the ceiling; on the front
            // car, the patch of roof that gives way under you in the chase is its own
            for (let s = s0 + FINE * 1.5; s < s1 - FINE; s += FINE) {
                put(u, y0 + FINE / 2, s, Material.Train);
                put(u, top, s, Material.Train, FINE, c === 0 && breaksAt(u - u1, s) ? BREAK_SEED : seed);
            }
            const lit = c === 0 && breaksAt(u - u1, RAIL.s) ? BREAK_SEED : seed;
            put(u, top - FINE, RAIL.s, Material.TrainLit, FINE, lit);
            // benches along both walls between the doors, and the straps over them
            if (!inDoor(u) && u - u0 > 2.25 && u1 - u > 2.25)
                for (const [s, inward] of [
                    [s0 + FINE * 1.5, 1],
                    [s1 - FINE * 1.5, -1]
                ] as const) {
                    put(u, y0 + FINE * 1.5, s, Material.TrainSeat);
                    put(u, y0 + FINE * 1.5, s + inward * FINE, Material.TrainSeat);
                    put(u, y0 + FINE * 2.5, s, Material.TrainSeat);
                    const rail = s + inward * FINE * 2;
                    put(u, top - FINE * 2, rail, Material.TrainTrim, FINE / 2);
                    if (Math.round((u - u0) / FINE) % 2 === 0) {
                        put(u, top - FINE * 3, rail, Material.TrainTrim, FINE / 2);
                        put(u, top - FINE * 4, rail, Material.TrainTrim, FINE / 2);
                    }
                }
        }
        // the ends: closed, but for the way through, a door a person goes through (the front and
        // back too). The train's own two ends are cab faces: dark glass over the stripe, the
        // destination lit above the way, a pair of lamps low down
        for (const u of [u0 + FINE / 2, u1 - FINE / 2]) {
            const cab = (c === 0 && u === u0 + FINE / 2) || (c === TRAIN.cars - 1 && u === u1 - FINE / 2);
            for (let y = y0 + FINE / 2; y < y1; y += FINE)
                for (let s = s0 + FINE * 1.5; s < s1 - FINE; s += FINE) {
                    const off = Math.abs(s - RAIL.s);
                    if (off < 1.5 && y < y0 + 10.5) continue;
                    let m: MaterialId = Material.Train;
                    if (cab) {
                        if (y > y0 + 4.5 && y < y1 - 1.5) m = Material.TrainDark;
                        if (Math.abs(y - (y0 + 3.4)) < FINE / 2) m = Material.TrainStripe;
                        if (y > y0 + 10.5 && y < y0 + 12 && off < 2.25) m = Material.TrainLit;
                        if (y > y0 + 1.5 && y < y0 + 3 && off > 2.25 && off < 3.75) m = Material.TrainLit;
                    }
                    put(u, y, s, m);
                }
        }
        // the bogies under each end, and the air conditioners on the roof
        for (const from of [u0 + 4.5, u1 - 12])
            for (let u = from + FINE / 2; u < from + 7.5; u += FINE) for (const s of [s0 + FINE * 1.5, s1 - FINE * 1.5]) put(u, y0 - FINE / 2, s, Material.TrainDark);
        for (let u = u0 + 12 + FINE / 2; u < u0 + 27; u += FINE) for (let s = RAIL.s - 2.625; s < RAIL.s + 3; s += FINE) put(u, y1 + FINE / 2, s, Material.TrainDark);
        // the racks over the benches, and the ad cards under them; none across your own window
        for (let u = u0 + 3 + FINE / 2; u < u1 - 3; u += FINE) {
            if (inDoor(u)) continue;
            for (const [s, inward] of [
                [s0 + FINE * 1.5, 1],
                [s1 - FINE * 1.5, -1]
            ] as const) {
                if (yourBay(u, s)) continue;
                put(u, y0 + 10.875, s + inward * FINE, Material.TrainTrim, FINE / 2);
                if (Math.floor((u - u0) / 2.25) % 2 === 0) put(u, y0 + 10.125, s, Material.TrainStripe);
            }
        }
        // a screen over each door, inside, and a pole beside it
        for (const d of TRAIN.doors) {
            const u = u0 + d;
            for (const s of [s0 + FINE * 1.5, s1 - FINE * 1.5]) {
                put(u - FINE / 2, y0 + 11.25, s, Material.TrainLit);
                put(u + FINE / 2, y0 + 11.25, s, Material.TrainLit);
                // but not the one that would stand in your face where you ride
                if (u === YOUR_DOOR && s < RAIL.s) continue;
                for (let y = y0 + FINE * 1.5; y < top - FINE; y += FINE) put(u + TRAIN.door / 2 + FINE, y, s + (s < RAIL.s ? FINE : -FINE), Material.TrainTrim, FINE / 2);
            }
        }
    }
};

/**
 * How the train comes together round you as you come out of the warp, in its own measures (it is
 * already running): from your feet along the cars, floor first, each part climbing after.
 * Mirrored in the `town` vertex shader (a test keeps the numbers equal).
 */
export const TRAIN_BUILD = { hold: 0.6, spread: 50, climb: 14 } as const;

/** Where your feet are in the train as its cubes are laid, along it. */
export const SEAT_U = CARRIAGE[0] - STOP;

/** When a cube of the train at `[u, y]`, as laid, comes in: seconds into the arrival's build. */
export const trainBuiltAt = (u: number, y: number) => TRAIN_BUILD.hold + Math.abs(u - SEAT_U) / TRAIN_BUILD.spread + Math.max(0, y - TRAIN_DECK) / TRAIN_BUILD.climb;

/** The tunnel's lamps: how many fine cubes apart along it (`station.ts` lays one each), how far a lamp's light reaches, and the share that stutter. */
export const LAMPS = { lamps: 8, reach: 2.6, dying: 0.4 } as const;
export const LAMP_EVERY = LAMPS.lamps * FINE;

/**
 * How lit you are riding in at `offset` (where the train is carried to), `time` seconds in:
 * none outside the tunnel; inside it dark, but for a flash as each lamp goes by the windows, and
 * the odd one stuttering, as a dying tube does.
 */
export const tunnelLightAt = (offset: number, time: number): number | undefined => {
    const u = CARRIAGE[0] + (offset - STOP);
    if (u < HALF || u > LINE.tunnel) return undefined;
    const lamp = Math.round(u / LAMP_EVERY);
    const near = Math.abs(u - lamp * LAMP_EVERY);
    const h = Math.sin(lamp * 127.1) * 43758.5;
    const dying = h - Math.floor(h) < LAMPS.dying;
    const stutter = dying && Math.sin(time * 47 + lamp) > 0 ? 0.15 : 1;
    return Math.max(0, 1 - near / LAMPS.reach) * stutter;
};

/** Where the door you leave by is, at the station: on the platform's side. */
export const DOORWAY: Vec3Tuple = [YOUR_DOOR + STOP, TRAIN_DECK + 0.35, PLATFORM_SIDE];

/**
 * The wreck in the chase (TUTORIAL 16.2, leg 4): the train comes out of the wall behind the
 * station toward the open arches, brakes, and stops with its front car over them as the
 * viaduct there gives way; the front car comes off its rail and drops nose first, hanging from
 * the second at the tunnel's mouth over the pit the quarter has become. You land on its roof, it
 * gives way, and as you run up the aisle the car slides back off its coupling into the pit.
 * `offset`: where it stops; `pivot`: the front car's back end along the line (`u`), which it
 * hangs from; `angle`: how far it comes down (its nose then on the ground); the seconds it
 * takes to come in, and to fall.
 */
const WRECK_OFFSET = -25.25 - WIDER;
export const WRECK = {
    offset: WRECK_OFFSET,
    from: WRECK_OFFSET + 70,
    pivot: -TRAIN_LENGTH / 2 + TRAIN.car + WRECK_OFFSET,
    angle: Math.asin((TRAIN_FLOOR - FLOOR) / TRAIN.car),
    arrive: 1.4,
    fall: 1.3
} as const;

/** Seconds into the wreck that it is down, hanging. */
export const WRECKED = WRECK.arrive + WRECK.fall;

/**
 * Once its roof breaks under you, the front car slides back off its coupling: down along itself
 * at `pull` (units a second, squared), tipping further at `tip` (radians a second, squared) up to
 * `most`; past `free` seconds it is off the coupling and falls (`g`). Where you leap off it, onto
 * the second car: `back` units from its back end, to `land` past the end it hung from.
 */
export const SLIDE = { pull: 4, tip: 0.05, most: 1.2, free: 2.4, g: 30 } as const;
/** It juddering as it slides: units of travel it catches and lets go by, how fast, how soon it builds. */
export const JUDDER = { amount: 0.35, rate: 11, build: 1.2 } as const;
/** Seconds the head is held round on the car after you leap off it. */
export const LOOK_BACK = 3.2;
export const OFF_CAR = { back: 3, land: 5 } as const;

/** The front car `t` seconds after its roof broke (none: not yet): how much further it has tipped, and how far it is carried (`u`, up). */
export const slideAt = (t: number | undefined): { tip: number; by: [number, number] } => {
    if (t === undefined || t <= 0) return { tip: 0, by: [0, 0] };
    const tip = Math.min(SLIDE.most, SLIDE.tip * t * t);
    const angle = WRECK.angle + tip;
    // catching on its coupling and letting go: a judder that builds as it goes
    const judder = JUDDER.amount * Math.min(1, t / JUDDER.build) * Math.sin(t * JUDDER.rate) * (0.6 + 0.4 * Math.sin(t * JUDDER.rate * 0.37));
    const along = 0.5 * SLIDE.pull * t * t + judder;
    const fallen = t > SLIDE.free ? 0.5 * SLIDE.g * (t - SLIDE.free) ** 2 : 0;
    return { tip, by: [-along * Math.cos(angle), -along * Math.sin(angle) - fallen] };
};

/** The wreck `t` seconds in: how far it is carried along the line, and how far its front car has come down (radians). */
export const wreckAt = (t: number): { offset: number; angle: number } => {
    const coming = Math.min(1, Math.max(0, t / WRECK.arrive));
    // braking hard: fast, then slower, then stopped
    const offset = WRECK.from + (WRECK.offset - WRECK.from) * (1 - (1 - coming) ** 2);
    // it falls: slow to tip, faster as it goes, then down
    const falling = Math.min(1, Math.max(0, (t - WRECK.arrive) / WRECK.fall));
    return { offset, angle: WRECK.angle * falling * falling };
};

/** The beats the wreck lies there through: from leg 4 of the chase to going over the edge. */
const WRECKED_BEATS = ['chase6', 'chase7', 'cliff', 'fall', 'through'];

/** What the train is doing: bringing you in, standing at the station, pulling out, coming by now and then, or wrecked in the chase. */
export type Run = 'riding' | 'standing' | 'departing' | 'running' | 'wrecking';

/**
 * The wreck in the chase, in the order it plays: the car comes down (`falling`), you land on its
 * roof (`landing`), the one that follows leaps on (`monster`), the roof gives way into the car
 * (`collapse`), you are inside (`inside`, where the fight is), then up it and off (`climb`).
 */
export const CAR_PHASES = ['falling', 'landing', 'monster', 'collapse', 'inside', 'climb'] as const;
export type CarPhase = (typeof CAR_PHASES)[number];
/** Seconds on the roof before the monster leaps on; the collapse's length; being inside before the climb. */
export const CAR = { landing: 0.8, collapse: 1.4, inside: 4 } as const;

/** Seconds the doors take to slide open or shut. */
const DOORS_MOVE = 0.8;

/**
 * The train through the opening, beat by beat: in on `ride`, at the platform with its doors open
 * on `platform`, away once you have left it, and after that by the timetable. Pure.
 */
export class TrainRun {
    run: Run = 'running';
    /** Seconds into what it is doing. */
    clock = 0;
    /** Seconds since the front car's roof broke under you, in the wreck (none: not yet). */
    broke: number | undefined;
    /** Seconds since you leapt off the wrecked car (none: not yet). */
    left: number | undefined;
    /** How far open its doors are, 0 to 1. */
    doors = 0;

    beat = (beat: string | undefined) => {
        if (beat && WRECKED_BEATS.includes(beat)) {
            // it comes off at leg 6; a world that hears of it later finds it down already, and gone
            if (this.run !== 'wrecking') {
                [this.run, this.clock] = ['wrecking', beat === 'chase6' ? 0 : 100];
                this.broke = beat === 'chase6' ? undefined : 100;
                this.left = undefined;
            }
            // not boarded (another way taken): it goes as you leave
            if (beat !== 'chase6' && this.broke === undefined) this.broke = 0;
            return;
        }
        // past the wreck (a fresh visit, or the opening over): it runs again
        if (this.run === 'wrecking') [this.run, this.clock, this.broke, this.left] = ['running', 0, undefined, undefined];
        if (beat === 'ride') {
            if (this.run !== 'riding') [this.run, this.clock] = ['riding', 0];
        } else if (beat === 'platform') {
            this.run = 'standing';
        } else if (this.run === 'standing') {
            [this.run, this.clock] = ['departing', 0];
        } else if (this.run === 'riding') {
            // skipped off the ride: it is simply gone, and comes by again later
            [this.run, this.clock] = ['running', 0];
        }
    };

    /** You land on the front car's roof, and it gives way: the car begins to slide back. */
    board = () => {
        if (this.run === 'wrecking' && this.broke === undefined) this.broke = 0;
    };

    /** You leap off the car's back end: the head is held round on it as it goes. */
    leave = () => {
        if (this.run === 'wrecking' && this.broke !== undefined && this.left === undefined) this.left = 0;
    };

    step = (dt: number) => {
        this.clock += dt;
        if (this.broke !== undefined) this.broke += dt;
        if (this.left !== undefined) this.left += dt;
        if (this.run === 'departing' && departAt(this.clock) === undefined) [this.run, this.clock] = ['running', 0];
        // open at the platform; burst open once the wreck is down
        const open = this.run === 'standing' || (this.run === 'wrecking' && this.clock > WRECKED) ? 1 : 0;
        this.doors += Math.sign(open - this.doors) * Math.min(Math.abs(open - this.doors), dt / DOORS_MOVE);
    };

    /** How far along the line it is carried, or nothing (between trains). */
    get offset(): number | undefined {
        if (this.run === 'riding') return rideAt(this.clock);
        if (this.run === 'standing') return STOP;
        if (this.run === 'departing') return departAt(this.clock);
        if (this.run === 'wrecking') return wreckAt(this.clock).offset;
        return trainAt(this.clock);
    }

    /** Where the wreck is in its order (nothing but `falling` is before the car is down). */
    get phase(): CarPhase | undefined {
        if (this.run !== 'wrecking') return undefined;
        if (this.broke === undefined) {
            const down = this.clock - WRECKED;
            return down < 0 ? 'falling' : down < CAR.landing ? 'landing' : 'monster';
        }
        return this.broke < CAR.collapse ? 'collapse' : this.broke < CAR.inside ? 'inside' : 'climb';
    }

    /** How far its front car has come down (radians; 0 but in the wreck). */
    get tilt(): number {
        return this.run === 'wrecking' ? wreckAt(this.clock).angle + slideAt(this.broke).tip : 0;
    }

    /** How far its front car is carried off the end it hung from (`u`, up), sliding back. */
    get slid(): [number, number] {
        return this.run === 'wrecking' ? slideAt(this.broke).by : [0, 0];
    }
}
