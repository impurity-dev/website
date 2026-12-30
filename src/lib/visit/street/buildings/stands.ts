/**
 * Where you stand in the street, and what the eyes rest on: each spot once, in the street's
 * own measures (`STANDS` in `street.ts` is how far along it each is). The way you walk between
 * them, and the point the head turns to for everything that can be looked at. Pure.
 */
import type { Pose } from '#lib/engine/cameras/director';
import { Way } from '#lib/engine/cameras/way';
import { Layout, type Route, type Waypoint } from '#lib/kit/waypoints';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { LookId } from '#lib/visit/street/folk/roam';
import { CHASE_WAYS, isChaseWay, LEGS, RUNS, type ChaseWay, type Mark } from '#lib/visit/street/ways/street-chase';
import { FIRST_LANE, LEANER, SECOND_LANE, SIGN_HIGH } from '#lib/visit/street/buildings/lanes';
import { tableOf } from '#lib/core/data/table';
import { FALL_SECONDS, fallingAt, RIFT } from '#lib/visit/street/fx/fall';
import {
    ALLEYS,
    ARCADE,
    CAFE,
    feetAt,
    FLOOR,
    GATE,
    HALF,
    RAIL,
    STALL,
    STREET_FEET,
    streetPoint,
    VENDING,
    CARRIAGE,
    DOORWAY,
    STATION_FEET,
    rideAt,
    rockAt,
    RIDE_SECONDS,
    STOP,
    EYES,
    gridOf,
    TRAIN,
    TRAIN_FLOOR,
    OFF_CAR,
    WRECK
} from '#lib/visit/street/street';
import { STALL_DOG } from '#lib/visit/street/folk/crowd';
import { PIT } from '#lib/visit/street/town/alive';
import { bendAt, onLine, turnedBy } from '#lib/visit/street/ways/line';
import { WELCOME_FACE } from '#lib/visit/street/rail/entrance';

export { EYES } from '#lib/visit/street/layout';

/**
 * Where you can be made to stand in the street: in the train as it stands at the station, at
 * its door, down the platform, through the gates and the stairs; its spots; and `out`, a few
 * paces down from the arcade's door, where you are on the way out when something stirs.
 */
export const STANDS_IN_ORDER = [
    'carriage',
    'doorway',
    'platform',
    'gates',
    'stairtop',
    'stairfoot',
    'mouth',
    'stall',
    'cafe',
    'alley',
    'lane1',
    'backalley',
    'lane2',
    'out',
    'door'
] as const;
/** A way of the chase, run from where its leg begins to where it ends (`chase.ts`). */
export type RunStand = `run:${string}`;
export type Stand = (typeof STANDS_IN_ORDER)[number] | RunStand | 'falling';

/** Whether a stand is one of the chase's runs. */
export const isRun = (stand: string): stand is RunStand => stand.startsWith('run:');

/** A point given on the street's grid, `[u, y, s]`, in the world. */
const grid = ([u, y, s]: Vec3Tuple) => streetPoint(s, u, y);

/** Where the arcade's big sign is: what you look at down the street. */
const ARCADE_SIGN = streetPoint(ARCADE.s, 0, FLOOR + ARCADE.door.high + 6);

/** What the eyes rest on in the train as it stands, in `[u, y, s]`, and the way there from the eyes. */
const FACE_CARRIAGE: Vec3Tuple = [CARRIAGE[0] - 16, CARRIAGE[1] + 6, RAIL.s - 40];
const FACE_FROM_CARRIAGE: Vec3Tuple = [FACE_CARRIAGE[0] - CARRIAGE[0], FACE_CARRIAGE[1] - CARRIAGE[1] - EYES, FACE_CARRIAGE[2] - CARRIAGE[2]];

/** Into a side alley, from before its mouth. */
function intoAlley(i: number): Vec3Tuple {
    const alley = ALLEYS[i];
    const { s, side, wide } = alley;
    // the first walk's long ones are looked down: the first to where the man leans, the second far down, where he will be
    const deep = alley === FIRST_LANE ? LEANER.d : alley === SECOND_LANE ? 90 : 6;
    return streetPoint(s + wide / 2, side * (HALF + deep), FLOOR + (alley === FIRST_LANE ? 4.5 : 5.5));
}

/** What the eyes rest on at each stand: down the street to the arcade, the stall, the espresso bar, the doors, back up the street. */
const FACES: Record<(typeof STANDS_IN_ORDER)[number], Vec3Tuple> = {
    // out of the train's windows, the platform side, a little ahead
    carriage: streetPoint(FACE_CARRIAGE[2], FACE_CARRIAGE[0], FACE_CARRIAGE[1]),
    doorway: streetPoint(RAIL.s - 40, -6, CARRIAGE[1] + 5),
    platform: streetPoint(0, -10, FLOOR + 8),
    gates: streetPoint(0, -9, FLOOR + 6),
    stairtop: streetPoint(0, -9, FLOOR + 6),
    stairfoot: ARCADE_SIGN,
    mouth: ARCADE_SIGN,
    stall: streetPoint(STALL.s + STALL.long / 2, STALL.side * (HALF - 3), FLOOR + 6.5),
    cafe: streetPoint(CAFE.s + CAFE.long / 2, CAFE.side * HALF, FLOOR + 11.5),
    // the first walk's two stops look into the two new alleys, and the old ones keep what they had
    alley: intoAlley(0),
    lane1: intoAlley(4),
    backalley: intoAlley(1),
    lane2: intoAlley(5),
    out: streetPoint(0, 0, FLOOR + 9),
    door: streetPoint(ARCADE.s, 0, FLOOR + 9)
};

/** Where the feet stand at each stand, in the street's grid. */
const FEET: Record<(typeof STANDS_IN_ORDER)[number], Vec3Tuple> = {
    carriage: grid(CARRIAGE),
    doorway: grid(DOORWAY),
    platform: grid(STATION_FEET.platform),
    gates: grid(STATION_FEET.gates),
    stairtop: grid(STATION_FEET.stairtop),
    stairfoot: grid(STATION_FEET.stairfoot),
    mouth: feetAt('mouth'),
    stall: feetAt('stall'),
    cafe: feetAt('cafe'),
    alley: feetAt('alley'),
    lane1: feetAt('lane1'),
    backalley: feetAt('backalley'),
    lane2: feetAt('lane2'),
    out: feetAt('out'),
    door: feetAt('door')
};

/** Where the way to a stand turns on the way from the one before: along the platform, then through the gates. */
const VIA: Partial<Record<(typeof STANDS_IN_ORDER)[number], Vec3Tuple[]>> = {
    gates: [grid([STATION_FEET.gates[0], STATION_FEET.platform[1], STATION_FEET.platform[2]])]
};

/** The stands in a line, as the road runs: off the train, down from the station, to the arcade. */
// eslint-disable-next-line no-restricted-syntax -- pure data built once from a table, not a service
export const STREET_WAY = new Way<(typeof STANDS_IN_ORDER)[number]>({ ids: STANDS_IN_ORDER, feet: FEET });

/** When you look down at your hands, seconds into the ride: as they come together out of the warp. */
export const HANDS = { at: 2.8, held: 1.6 } as const;

/**
 * Seconds into the ride when the welcome tower's top shows over the roofs, and the moments the
 * eyes are held on it until it is abeam.
 */
const WELCOME_SEEN = 26.8;
const WELCOME_TIMES = Array.from({ length: 8 }, (_, i) => WELCOME_SEEN + i * 0.5);

/** Where the eyes are, in the line's own frame, `t` seconds in, leaning to the window. */
const eyesAt = (t: number): Vec3Tuple => {
    const u = CARRIAGE[0] + rideAt(t) - STOP;
    return onLine([u, CARRIAGE[1] + EYES, CARRIAGE[2] - LEAN]);
};

/**
 * Round and up (degrees, as `RIDE_LOOKS` has them) to look at the top of the welcome tower from
 * the eyes `t` seconds in: its face, the middle of it, where it tops out. Pure geometry, so the
 * tower may be moved and the look follows.
 */
export const welcomeLook = (t: number): { round: number; up: number } => {
    const eyes = eyesAt(t);
    const top: Vec3Tuple = [WELCOME_FACE.u, FLOOR + WELCOME_FACE.look, WELCOME_FACE.s];
    const heading = bendAt(CARRIAGE[0] + rideAt(t) - STOP).heading;
    const [fu, fy, fs] = turnedBy([top[0] - eyes[0], top[1] - eyes[1], top[2] - eyes[2]], -heading);
    return {
        round: (Math.atan2(-fu, -fs) * 180) / Math.PI,
        up: Math.min(60, (Math.atan2(fy, Math.hypot(fu, fs)) * 180) / Math.PI)
    };
};

/** How far in from where you stand your face comes to the glass, leaning. */
const LEAN = 2.4;

/**
 * What the eyes rest on through the ride, and from when (seconds): which way, as an angle round
 * from straight out of your window (0) toward the way you are going (90), and how far up.
 */
export const RIDE_LOOKS: readonly { at: number; round: number; up: number; lean: number }[] = [
    // down the length of your car as it comes together round you, and the people in it (the
    // first two seconds or so are in the warp's voxel tunnel: the ride begins as it does)
    { at: 0, round: -80, up: -5, lean: 0 },
    // a look down at your hands, as you find you have them (owner, 2026-12-10)
    { at: HANDS.at - 0.4, round: -80, up: -5, lean: 0 },
    { at: HANDS.at + 0.4, round: -80, up: -38, lean: 0 },
    { at: HANDS.at + HANDS.held, round: -80, up: -38, lean: 0 },
    { at: 5, round: -80, up: -5, lean: 0 },
    // to the window: the town going by under it
    { at: 7.1, round: 10, up: -14, lean: 1 },
    { at: 8.9, round: 28, up: -8, lean: 1 },
    // ahead and over the roofs: the city being built, far off, swinging as the line bends
    { at: 10.9, round: 42, up: 1, lean: 1 },
    // drawn round, a little at a time, toward where the tower will stand: it is not swung to at once
    ...[18, 20, 22, 24, 26].map((at) => ({ at, round: welcomeLook(at).round, up: 2, lean: 1 })),
    // the welcome tower, as it comes up over the roofs: the eyes go to its top and follow it up
    // and round as the train runs by (`welcomeLook`; owner, 2026-12-17: further out, and not early)
    ...WELCOME_TIMES.map((at, i, all) => ({
        at,
        ...welcomeLook(at),
        lean: i === all.length - 1 ? 0.6 : 1
    })),
    // into the tunnel: back in the lit car with the others, looking back as before
    { at: 32.75, round: -65, up: -4, lean: 0 },
    { at: 33.25, round: -65, up: -4, lean: 0 }
];

/** How far in from where you stand your face comes to the glass, leaning. */

/**
 * A value between two keys at `x` (0 to 1), its pace carried through each key rather than
 * stopping there (a monotone cubic: never overshoots, holds where the keys hold). `v` and `t` are
 * the keys either side of the two, and when they are.
 */
const smooth = (v: number[], t: number[], x: number) => {
    const slope = (a: number, b: number) => (t[b] === t[a] ? 0 : (v[b] - v[a]) / (t[b] - t[a]));
    const pace = (a: number, b: number, c: number) => {
        const [p, q] = [slope(a, b), slope(b, c)];
        return p * q <= 0 ? 0 : (2 * p * q) / (p + q);
    };
    const h = t[2] - t[1];
    const [m1, m2] = [pace(0, 1, 2), pace(1, 2, 3)];
    const [x2, x3] = [x * x, x * x * x];
    return (2 * x3 - 3 * x2 + 1) * v[1] + (x3 - 2 * x2 + x) * h * m1 + (-2 * x3 + 3 * x2) * v[2] + (x3 - x2) * h * m2;
};

/**
 * The head `t` seconds into the ride, in the train's own `[u, y, s]`: from the eyes to what they
 * rest on, and how far they have leaned to the window (0 to 1). It ends as you stand looking at
 * the platform as the train stops.
 */
export const rideGaze = (t: number): { look: Vec3Tuple; lean: number } => {
    const toward = ({ round, up }: { round: number; up: number }): Vec3Tuple => {
        const [a, b] = [(round * Math.PI) / 180, (up * Math.PI) / 180];
        return [-40 * Math.sin(a) * Math.cos(b), 40 * Math.sin(b), -40 * Math.cos(a) * Math.cos(b)];
    };
    const keys = [...RIDE_LOOKS.map((k) => ({ at: k.at, look: toward(k), lean: k.lean })), { at: RIDE_SECONDS, look: FACE_FROM_CARRIAGE, lean: 0 }];
    const next = keys.findIndex((k) => k.at > t);
    if (next === 0) return keys[0];
    if (next < 0) return keys[keys.length - 1];
    const [from, to] = [keys[next - 1], keys[next]];
    const at = (i: number) => keys[Math.min(Math.max(i, 0), keys.length - 1)];
    const x = (t - from.at) / (to.at - from.at);
    const along = (pick: (k: (typeof keys)[number]) => number) =>
        smooth([pick(at(next - 2)), pick(from), pick(to), pick(at(next + 1))], [at(next - 2).at, from.at, to.at, at(next + 1).at], x);
    return {
        look: [0, 1, 2].map((i) => along((k) => k.look[i])) as Vec3Tuple,
        lean: along((k) => k.lean)
    };
};

/**
 * Where the eyes are `t` seconds into the ride in: in the train by your door, carried along the
 * line with it and round its bend (`rideAt`, `line.ts`), looking where `rideGaze` has them.
 */
export const ridingAt = (t: number): Pose => {
    const u = CARRIAGE[0] + rideAt(t) - STOP;
    const { look, lean } = rideGaze(t);
    const rock = rockAt(t);
    const [bu, by, bs] = onLine([u, CARRIAGE[1], CARRIAGE[2] - LEAN * lean]);
    const [du, dy, ds] = turnedBy(look, bendAt(u).heading);
    const [su, , ss] = turnedBy([0, 0, rock.side], bendAt(u).heading);
    return {
        position: grid([bu + su, by + EYES + rock.up, bs + ss]),
        // the eyes give less than the body, so the view tips a little with each lurch
        target: grid([bu + du + su * 0.3, by + EYES + dy + rock.up * 0.3, bs + ds + ss * 0.3])
    };
};

/** Down into the drop past the shutter, once it has given way. */
const DROP = streetPoint(GATE.s - 30, 0, FLOOR - 78);

/** The feet of a point of the chase. */
const markAt = ([u, s, lift = 0]: Mark) => streetPoint(s, u, STREET_FEET + lift);

/** Each way of the chase, on foot: from its leg's start, through its points, to its end. */
export const RUN_WAYS: Readonly<Record<ChaseWay, Way<string>>> = tableOf(CHASE_WAYS, (word) => {
    const marks = RUNS[word];
    const ids = marks.map((_, i) => String(i));
    return new Way({ ids, feet: Object.fromEntries(marks.map((m, i) => [String(i), markAt(m)])) });
});

/** The way a run of the chase takes. */
export const runWay = (stand: RunStand) => RUN_WAYS[wordOfRun(stand)];

/** The word of the way a run stand is on. */
export const wordOfRun = (stand: RunStand): ChaseWay => {
    const word = stand.slice(4);
    if (!isChaseWay(word)) throw new Error(`no such way: ${stand}`);
    return word;
};

/**
 * Where the chase's legs begin and end, in order, each a waypoint: it begins at the `out` stand
 * (leaving FOUR NINES) and comes out before the barrier. A leg's ways run between its two ends.
 */
const ENDS = ['out', 'lane', 'stallside', 'climbfoot', 'rooftop', 'roofedge', 'trainside', 'barrier'] as const;
/** The waypoint in the middle of a way of the chase, which is two hops through it. */
const midOf = (word: string): RunStand => `run:${word}`;
/**
 * Everything the visitor can stand at in the street as a table (`kit/waypoints`): the stands, the
 * ends of the chase's legs and the middle of each way between them. Move a stand or a point of a
 * way (`street.ts`, `chase.ts`) and the walking follows; add a waypoint and its ways here.
 */
const streetTable = () => {
    const waypoints: Record<string, Waypoint> = {};
    for (const id of STANDS_IN_ORDER) waypoints[id] = { at: FEET[id], look: FACES[id] };
    const ways: Route[] = STANDS_IN_ORDER.slice(1).map((to, i) => ({
        from: STANDS_IN_ORDER[i],
        to,
        via: VIA[to]
    }));
    // the ends of each leg: the first is the `out` stand, the rest come out where the next begins
    LEGS.forEach((leg, i) => {
        const [from, to] = [ENDS[i], ENDS[i + 1]];
        const [start, end] = [markAt(leg.from), markAt(leg.to)];
        waypoints[to] ??= { at: end, look: end };
        waypoints[from] ??= { at: start, look: end };
        for (const word of [...Object.keys(leg.ways), ...Object.keys(leg.tools ?? {})].filter(isChaseWay)) {
            const marks = RUNS[word];
            // the way goes from one end through its middle to the other
            const middle = Math.floor(marks.length / 2);
            const mid = midOf(word);
            waypoints[mid] = { at: markAt(marks[middle]), look: markAt(marks[middle + 1]) };
            ways.push({ from, to: mid, via: marks.slice(1, middle).map(markAt) }, { from: mid, to, via: marks.slice(middle + 1, -1).map(markAt) });
        }
    });
    return { waypoints, ways };
};
// eslint-disable-next-line no-restricted-syntax -- pure data built once from a table, not a service
export const STREET_LAYOUT = new Layout({ table: streetTable() });

/** The waypoint a run of the chase comes out at, and where it starts: its leg's two ends. */
export const runEnds = (stand: RunStand): { from: string; to: string } => {
    const leg = LEGS.findIndex((l) => stand.slice(4) in l.ways || stand.slice(4) in (l.tools ?? {}));
    return { from: ENDS[leg], to: ENDS[leg + 1] };
};

/** Where the eyes are, standing at a stand, and what they rest on. */
export const standAt = (spot: Stand): Pose => {
    // falling: where the fall ends, at the portal (the walker follows `fallingAt` there)
    if (spot === 'falling') return fallingAt(FALL_SECONDS + RIFT.reached);
    if (isRun(spot)) {
        const way = runWay(spot);
        const [x, y, z] = way.pointOn(way.length).at;
        // at the end of a run, on the way it was going
        const marks = RUNS[wordOfRun(spot)];
        const [[u0, s0], [u1, s1]] = marks.slice(-2);
        const far = 40 / (Math.hypot(u1 - u0, s1 - s0) || 1);
        const ahead = streetPoint(s1 + (s1 - s0) * far, u1 + (u1 - u0) * far, y + EYES);
        return { position: [x, y + EYES, z], target: ahead };
    }
    const [x, y, z] = FEET[spot];
    return { position: [x, y + EYES, z], target: FACES[spot] };
};

/**
 * What each way of the chase is aimed at while it is offered (its crosshair, and where the head
 * turns as it is typed): the middle of its points, at about the height of the eyes.
 */
export const WAY_AIMS: Readonly<Record<ChaseWay, Vec3Tuple>> = tableOf(CHASE_WAYS, (word) => {
    const marks = RUNS[word];
    const [x, y, z] = markAt(marks[Math.floor((marks.length - 1) / 2)]);
    return [x, y + EYES * 0.8, z];
});

/** How far either side of the car its pull on the feet fades in, as you come to it. */
const ONTO_CAR = 1.5;

/**
 * A point of the way up the wrecked car (`run:train`), with the car tipped `tilt` (radians) and
 * carried `slid` (`u`, up) off the end it hung from: carried with it, turned about that end (as
 * the `town` shader turns its cubes), so the feet stay on its floor as it falls and slides back.
 * Ground beside it is pulled up toward it, so you leap onto it rather than walk into the air;
 * and the leap off its back end onto the second car goes from it to that, still. Down and not
 * sliding, it is where the way is.
 */
export const onFallingCar = (at: Vec3Tuple, tilt: number, slid: readonly [number, number] = [0, 0]): Vec3Tuple => {
    const [u, y, s] = gridOf(at);
    const off = Math.abs(s - RAIL.s);
    const [from, to] = [WRECK.pivot - OFF_CAR.back, WRECK.pivot + OFF_CAR.land];
    if (u > to || off > TRAIN.half + ONTO_CAR) return at;
    const k = Math.min(1, (TRAIN.half + ONTO_CAR - off) / ONTO_CAR) * Math.min(1, Math.max(0, (to - u) / (to - from)));
    const turn = (tilt - WRECK.angle) * k;
    const [du, dy] = [u - WRECK.pivot, y - TRAIN_FLOOR];
    return streetPoint(s, WRECK.pivot + du * Math.cos(turn) - dy * Math.sin(turn) + slid[0] * k, TRAIN_FLOOR + du * Math.sin(turn) + dy * Math.cos(turn) + slid[1] * k);
};

/** What the head can be turned to in the street: what can be looked at, and the drop. */
export type Regard = LookId | 'lane1' | 'lane2' | 'lane2sign' | 'drop' | 'wreck' | 'folk' | 'pit';

/** What the head turns to for each thing that can be looked at in the street. */
export const LOOK_AT: Record<Regard, Vec3Tuple> = {
    mouth: FACES.mouth,
    stall: FACES.stall,
    cafe: FACES.cafe,
    alley: FACES.alley,
    backalley: FACES.backalley,
    lane1: FACES.lane1,
    lane2: FACES.lane2,
    // the sign over the second alley's mouth that points into it (the first of `walk-*` in `signage/street-signs.ts`)
    lane2sign: streetPoint(SECOND_LANE.s + SECOND_LANE.wide / 2 - 2.5, -(HALF + 12), SIGN_HIGH),
    door: FACES.door,
    arcade: ARCADE_SIGN,
    signs: streetPoint(100, -HALF, 34),
    lanterns: streetPoint(55, 0, 12),
    vending: streetPoint(VENDING[0].s, -HALF, FLOOR + 3),
    wires: streetPoint(60, 0, 24),
    rail: streetPoint(RAIL.s, 0, RAIL.y),
    shutter: streetPoint(GATE.s, 0, FLOOR + GATE.shutter.high / 2),
    cook: streetPoint(STALL.s + 3, HALF - 3, FLOOR + 6.5),
    barista: streetPoint(CAFE.s + 6.4, -(HALF + 3), FLOOR + 6),
    machine: streetPoint(CAFE.s + 9.75, -(HALF + 1.9), FLOOR + 6),
    people: streetPoint(92, HALF - 1.5, FLOOR + 6),
    dogs: grid([STALL_DOG[0], STALL_DOG[1] + 2, STALL_DOG[2]]),
    // the tower, over the roofs
    eye: [-200, 270, 176],
    drop: DROP,
    // back down the street, at everyone on it
    folk: streetPoint(140, -2, FLOOR + 7),
    // the train over the arches behind the street, coming down
    wreck: streetPoint(RAIL.s, -50, FLOOR + 9),
    // from the roofs, down into the pit the quarter is becoming
    pit: streetPoint(PIT.middle.s, PIT.middle.u, FLOOR - 12)
};
