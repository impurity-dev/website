/**
 * What the body does on each stretch of a way of the chase: runs it, or vaults, leaps, drops,
 * slides or swings, each placed by hand over a thing in the street that is seen ahead (a ticket
 * gate, the fence, the falling car, the wire over the stall). A move takes its own time: the feet
 * slow to it, so the legs, the arms and the eyes go over the thing together. Pure: where the eyes
 * go and what they look at, a stretch at a time.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { RUN_PACE, RUNS, type ChaseWay, type Mark } from './street-chase';
import { STREET_FEET, streetPoint } from '#lib/visit/street/layout';
import { TREADMILL } from './train';

export type MoveKind = 'run' | 'vault' | 'climb' | 'leap' | 'drop' | 'slide' | 'swing';

/** A move on a way: from stretch `at`, over `span` stretches (one unless said), taking `seconds`. */
export type Move = {
    kind: Exclude<MoveKind, 'run'>;
    at: number;
    span?: number;
    seconds: number;
    /** What it is over, as seen ahead. */
    over: string;
    /** What it lands on gives way under it (the falling car's roof). */
    breaks?: boolean;
};

/** The moves of each way, by the stretch (from its leg's start) each begins on. The rest is run. */
export const PARKOUR: Readonly<Partial<Record<ChaseWay, readonly Move[]>>> = {
    wires: [{ kind: 'slide', at: 2, seconds: 0.7, over: 'a tentacle slung low over the pavement' }],
    stairs: [
        { kind: 'vault', at: 1, seconds: 0.5, over: 'a ticket gate' },
        { kind: 'drop', at: 2, seconds: 0.5, over: 'the far end of the gate' }
    ],
    fence: [
        { kind: 'vault', at: 2, seconds: 0.55, over: 'the fence at the back of the platform' },
        { kind: 'drop', at: 3, seconds: 0.95, over: 'the road, far below' }
    ],
    train: [
        { kind: 'leap', at: 1, seconds: 0.75, over: 'the flat roof of the front car' },
        {
            kind: 'drop',
            at: 3,
            seconds: 0.4,
            over: 'the aisle, as the glass gives way',
            breaks: true
        },
        { kind: 'leap', at: 5, seconds: 1.1, over: 'the gap opened to the second car, long and slow' }
    ],
    gantry: [
        { kind: 'drop', at: 1, seconds: 0.8, over: 'the roof of the shed below' },
        { kind: 'drop', at: 2, seconds: 0.45, over: 'the ground beside the shed' },
        { kind: 'slide', at: 13, seconds: 0.7, over: 'the girder fallen across the landing' }
    ],
    door: [{ kind: 'drop', at: 1, seconds: 0.5, over: 'the stair under the hatch' }],
    escape: [
        { kind: 'climb', at: 1, seconds: 1.8, over: 'the ladder up to the first landing' },
        { kind: 'vault', at: 9, seconds: 0.45, over: 'the edge of the roof' }
    ],
    pipe: [
        { kind: 'climb', at: 1, seconds: 2.2, over: 'the drainpipe, four storeys' },
        { kind: 'vault', at: 2, seconds: 0.45, over: 'the edge of the roof' }
    ],
    gap: [
        { kind: 'vault', at: 1, seconds: 0.45, over: 'the air-conditioning unit' },
        { kind: 'leap', at: 2, seconds: 0.85, over: 'the gap, down to the next roof' },
        { kind: 'leap', at: 4, seconds: 0.55, over: 'the narrow gap to the third roof' }
    ],
    ledge: [{ kind: 'drop', at: 1, seconds: 0.7, over: 'the third roof, a storey down' }],
    cable: [
        { kind: 'swing', at: 1, span: 2, seconds: 1.6, over: 'the cable from the mast' },
        { kind: 'drop', at: 3, seconds: 0.4, over: 'the third roof' }
    ],
    swing: [
        { kind: 'swing', at: 0, span: 5, seconds: 1.6, over: 'the wire over the noodle stall' },
        { kind: 'drop', at: 5, seconds: 0.45, over: 'the street past the stall' }
    ]
};

/**
 * Stretches run at a share of a run (the treadmill, owner 2026-12-21): the aisle of the car as it
 * slides back takes the floor from under your feet, `TREADMILL.share` of a run to the second car.
 */
const LABOURED: Readonly<Partial<Record<ChaseWay, ReadonlyMap<number, number>>>> = { train: new Map([[4, TREADMILL.share]]) };

/** A glance down on the way, over the edge at the quarter going into its pit: on stretch `at`, at `look`. */
export type Sight = { at: number; look: Mark; what: string };

/** How much a glance down turns the head, at most (in the middle of its stretch). */
export const SIGHT_WEIGHT = 0.6;

/** The glances down of each way across the roofs, by the stretch they are on. */
export const SIGHTS: Readonly<Partial<Record<ChaseWay, readonly Sight[]>>> = {
    // the pit is the second roof's (plan 07): none on the climb or the first roof, whose glance was the pipe's
    ledge: [{ at: 2, look: [-84.5, 30, -14], what: 'the arches, standing over the pit' }],
    cable: [{ at: 2, look: [-76, 45, -14], what: 'the pit between the roofs, under the cable' }],
    door: [{ at: 0, look: [-86.5, 30, -10], what: 'the car hanging over the pit' }]
};

/** The move a stretch is part of, if any, and how far into the move it begins (a share). */
export const moveOn = (word: ChaseWay, stretch: number): Move | undefined => PARKOUR[word]?.find((m) => stretch >= m.at && stretch < m.at + (m.span ?? 1));

/** Each stretch of the way named `word`, from its leg's start to its end. */
export const movesOf = (word: ChaseWay): MoveKind[] => RUNS[word].slice(1).map((_, i) => moveOn(word, i)?.kind ?? 'run');

const feet = ([u, s, lift = 0]: Mark): Vec3Tuple => streetPoint(s, u, STREET_FEET + lift);
const dist = (a: Vec3Tuple, b: Vec3Tuple) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/** The feet's points of a way, in the world. */
export const pointsOf = (word: ChaseWay): Vec3Tuple[] => RUNS[word].map(feet);

/** How long each stretch is, in the world (as the feet measure it). */
export const lengthsOf = (word: ChaseWay): number[] => {
    const points = pointsOf(word);
    return points.slice(1).map((b, i) => dist(points[i], b));
};

/** Seconds on each stretch: run at the chase's pace, or a move's own time shared over its stretches. */
export const stretchSeconds = (word: ChaseWay): number[] => {
    const lengths = lengthsOf(word);
    return lengths.map((length, i) => {
        const move = moveOn(word, i);
        if (!move) return length / (RUN_PACE * (LABOURED[word]?.get(i) ?? 1));
        const span = lengths.slice(move.at, move.at + (move.span ?? 1));
        return (move.seconds * length) / (span.reduce((a, b) => a + b, 0) || 1);
    });
};

/** How fast the feet go on each stretch, as a share of the run: slower through a move. */
export const stretchRates = (word: ChaseWay): number[] => {
    const lengths = lengthsOf(word);
    return stretchSeconds(word).map((seconds, i) => lengths[i] / RUN_PACE / (seconds || 1));
};

/** Seconds into a run of the way named `word` before its first move of `kind` begins, if it has one. */
export const secondsTo = (word: ChaseWay, kind: Move['kind']): number | undefined => {
    const move = PARKOUR[word]?.find((m) => m.kind === kind);
    if (!move) return undefined;
    return stretchSeconds(word)
        .slice(0, move.at)
        .reduce((a, b) => a + b, 0);
};

/** Seconds to run the way named `word`, moves and all. */
export const runSeconds = (word: ChaseWay) => stretchSeconds(word).reduce((a, b) => a + b, 0);

/**
 * Where one of them stands in the way (owner, 2026-12-10: killing is part of the run), on the ways
 * of legs 2, 4 and 6: `share` of the way along stretch `at`, always one that is run, never a move
 * or the falling car. A way with none (`swing`) goes over their heads.
 */
export const BLOCKS: Readonly<Partial<Record<ChaseWay, { at: number; share: number }>>> = {
    stall: { at: 2, share: 0.7 },
    lanterns: { at: 1, share: 0.9 },
    club: { at: 2, share: 0.4 },
    escape: { at: 4, share: 0.8 },
    pipe: { at: 3, share: 0.8 },
    train: { at: 6, share: 0.7 },
    gantry: { at: 3, share: 0.7 },
    door: { at: 4, share: 0.7 }
};

/**
 * Seconds of the run before you would reach it that it is there. The world takes about
 * `0.25` of them to slow (the head's easing), so you pull up a few paces short.
 */
export const BLOCK_LEAD = 0.55;

/** The one blocking the way named `word`, if any: seconds into the run it appears, and where. */
export const blockOf = (word: ChaseWay): { comes: number; spot: Vec3Tuple } | undefined => {
    const block = BLOCKS[word];
    if (!block) return undefined;
    const seconds = stretchSeconds(word);
    const [a, b] = pointsOf(word).slice(block.at, block.at + 2);
    const reached = seconds.slice(0, block.at).reduce((x, y) => x + y, 0) + seconds[block.at] * block.share;
    return {
        comes: Math.max(0, reached - BLOCK_LEAD),
        spot: a.map((v, i) => v + (b[i] - v) * block.share) as Vec3Tuple
    };
};

/**
 * The foes in the wrecked car's aisle (plan 08, `WRECK-FOES`): the run holds `hold` of the way along the aisle's stretch
 * until the one that climbs the car and these are down, and foe `n` stands `foes[n]` ahead of you, never nearer than the clear.
 */
export const AISLE = { way: 'train', stretch: 4, hold: 0.15, foes: [14, 18] } as const satisfies { way: ChaseWay; stretch: number; hold: number; foes: readonly number[] };

/** Seconds into the run of the wreck that it holds mid-aisle, until what comes up the car is down. */
export const aisleHoldAt = (): number => {
    const seconds = stretchSeconds(AISLE.way);
    return seconds.slice(0, AISLE.stretch).reduce((a, b) => a + b, 0) + seconds[AISLE.stretch] * AISLE.hold;
};

/**
 * Which stretch of the way named `word` the feet at `at` are on: the nearest, across the ground,
 * never one before `since` (the way is run forward).
 */
export const stretchAt = (word: ChaseWay, at: Vec3Tuple, since = 0): number => {
    const points = pointsOf(word);
    let best = since;
    let near = Infinity;
    for (let i = since; i < points.length - 1; i++) {
        const [a, b] = [points[i], points[i + 1]];
        const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
        const long = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((at[0] - a[0]) * dx + (at[2] - a[2]) * dz) / long));
        const off = Math.hypot(at[0] - a[0] - dx * t, at[2] - a[2] - dz * t);
        // a tie goes to the later: at a corner, the stretch just begun
        if (off <= near + 1e-3) {
            near = off;
            best = i;
        }
    }
    return best;
};

/** How far along stretch `i` the feet at `at` are, a share of it (across the ground). */
const alongStretch = (points: Vec3Tuple[], i: number, at: Vec3Tuple) => {
    const [a, b] = [points[i], points[i + 1]];
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
    const long = dx * dx + dz * dz;
    if (!long) return 0;
    return Math.max(0, Math.min(1, ((at[0] - a[0]) * dx + (at[2] - a[2]) * dz) / long));
};

/**
 * How far ahead along the way the eyes lead on a run (world units: a little under a second), so a
 * corner is turned into as a runner does, not after it.
 */
export const LEAD = 20;

/**
 * The point `lead` on along the way named `word` from the feet at `at` on stretch `stretch`
 * (across the ground; its height the way's there). At the way's end, its end.
 */
export const leadOf = (word: ChaseWay, at: Vec3Tuple, stretch: number, lead = LEAD): Vec3Tuple => {
    const points = pointsOf(word);
    const flat = (i: number) => Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][2] - points[i][2]);
    let i = Math.max(0, Math.min(stretch, points.length - 2));
    let k = alongStretch(points, i, at);
    let left = lead;
    while (i < points.length - 1) {
        const long = flat(i) || 0;
        const rest = (1 - k) * long;
        if (rest >= left && long > 0) {
            const t = k + left / long;
            return points[i].map((v, j) => v + (points[i + 1][j] - v) * t) as Vec3Tuple;
        }
        left -= rest;
        i += 1;
        k = 0;
    }
    return points[points.length - 1];
};

const bump = (u: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, u)));
const smooth = (u: number) => {
    const k = Math.min(1, Math.max(0, u));
    return k * k * (3 - 2 * k);
};

/**
 * How far ahead (world units, about a quarter of a metre each) a move is looked at before it
 * begins: about a second at a run.
 */
export const LOOK_AHEAD = 28;

/**
 * Where the eyes go over a move, `q` of the way through it, above (or below) the straight line
 * the feet are carried along from its start to its end, `rise` up.
 */
export const liftIn = (kind: Move['kind'], q: number, rise: number, length: number): number => {
    switch (kind) {
        // up onto it early, the hands planted, a small hop at the top, then on
        case 'vault': {
            const up = 1 - (1 - Math.min(1, q / 0.55)) ** 3;
            return rise * (up - q) + 0.8 * bump(q);
        }
        // an arc, higher the longer it is
        case 'leap':
            return Math.min(5, 1 + 0.15 * length) * 4 * q * (1 - q);
        // off with a little spring, then falling ever faster
        case 'drop':
            return rise * (q * q - q) + 1.2 * bump(q) * (1 - q);
        // down low under it, and up again
        case 'slide':
            return -3.4 * smooth(q / 0.2) * (1 - smooth((q - 0.8) / 0.2));
        // the wire's own arc is in the points
        case 'swing':
        case 'climb':
            return 0;
    }
};

/** What the eyes do on a way at one moment. */
export type Parkour = {
    stretch: number;
    /** The move under way, and how far through it (a share), if any. */
    move?: Move;
    q: number;
    /** Up or down from where the feet carry the eyes. */
    lift: number;
    /** What the eyes are drawn to (the thing coming, or where you will land), and how much. */
    look?: Vec3Tuple;
    weight: number;
};

/**
 * Where the eyes go and what they look at, on the way named `word` with the feet at `at` on
 * stretch `stretch`: a run looks ahead to the next move's thing as it comes; a move carries the
 * eyes on its own path, looking where it lands.
 */
export const parkourAt = (word: ChaseWay, at: Vec3Tuple, stretch: number): Parkour => {
    const parkour = movingAt(word, at, stretch);
    // a glance down over the edge, in the middle of its stretch, unless a move holds the eyes more
    const sight = SIGHTS[word]?.find((s) => s.at === stretch);
    if (!sight) return parkour;
    const weight = SIGHT_WEIGHT * bump(alongStretch(pointsOf(word), stretch, at));
    return weight > parkour.weight ? { ...parkour, look: feet(sight.look), weight } : parkour;
};

const movingAt = (word: ChaseWay, at: Vec3Tuple, stretch: number): Parkour => {
    const points = pointsOf(word);
    const lengths = lengthsOf(word);
    const move = moveOn(word, stretch);
    if (move) {
        const span = move.span ?? 1;
        const total = lengths.slice(move.at, move.at + span).reduce((a, b) => a + b, 0) || 1;
        const before = lengths.slice(move.at, stretch).reduce((a, b) => a + b, 0);
        const q = Math.min(1, (before + alongStretch(points, stretch, at) * lengths[stretch]) / total);
        const [from, to] = [points[move.at], points[move.at + span]];
        const lift = liftIn(move.kind, q, to[1] - from[1], total);
        // over it, the eyes go to where you will come down; on the wire, ahead and then down
        const weight = move.kind === 'swing' ? 0.5 * smooth((q - 0.6) / 0.3) : move.kind === 'slide' ? 0.2 : move.kind === 'drop' ? 0.45 : 0.45 * (1 - smooth((q - 0.6) / 0.4));
        const land = move.kind === 'swing' ? (points[move.at + span + 1] ?? to) : to;
        // a leap down onto something (the falling car's roof, a lower roof): at it, not past it
        const down = move.kind === 'leap' && from[1] - land[1] > LEAP_DOWN;
        // straight down through something (the car's roof): on along the way it goes next
        const next = points[move.at + span + 1];
        const sheer = move.kind === 'drop' && next && Math.hypot(to[0] - from[0], to[2] - from[2]) < 2;
        const look = down ? land : sheer ? past(land, next) : past(from, land);
        return { stretch, move, q, lift, look, weight };
    }
    // running: the next move's thing draws the eyes as it comes
    const next = PARKOUR[word]?.find((m) => m.at > stretch);
    if (!next) return { stretch, q: 0, lift: 0, weight: 0 };
    let away = (1 - alongStretch(points, stretch, at)) * lengths[stretch];
    for (let i = stretch + 1; i < next.at; i++) away += lengths[i];
    if (away > LOOK_AHEAD) return { stretch, q: 0, lift: 0, weight: 0 };
    // the top of what is vaulted, the wire, where a leap or a drop comes down
    const look = points[next.at + 1];
    // coming off a move, the draw eases in over `LOOK_EASE` of running: it never snaps on as the move ends
    const ended = PARKOUR[word]?.filter((m) => m.at + (m.span ?? 1) <= stretch).at(-1);
    let since = Infinity;
    if (ended) {
        since = alongStretch(points, stretch, at) * lengths[stretch];
        for (let i = ended.at + (ended.span ?? 1); i < stretch; i++) since += lengths[i];
    }
    return { stretch, q: 0, lift: 0, look, weight: 0.5 * smooth(1 - away / LOOK_AHEAD) * smooth(since / LOOK_EASE) };
};

/** How far (units) of running it takes, after a move ends, for what draws the eyes to the next one to come to its full pull. */
const LOOK_EASE = 6;

/** How far down a leap comes before the eyes stay on where it lands, not past it. */
export const LEAP_DOWN = 4;

/** How far past where a move comes down the eyes go: never straight down at the feet. */
export const LOOK_PAST = 12;

/** A point `LOOK_PAST` on past `land`, the way `from` it, on the ground. */
const past = (from: Vec3Tuple, land: Vec3Tuple): Vec3Tuple => {
    const [dx, dz] = [land[0] - from[0], land[2] - from[2]];
    const long = Math.hypot(dx, dz) || 1;
    return [land[0] + (dx / long) * LOOK_PAST, land[1], land[2] + (dz / long) * LOOK_PAST];
};

/** The moves that end on the feet: a landing the eyes come down into. */
export const LANDS: ReadonlySet<Move['kind']> = new Set(['vault', 'leap', 'drop', 'swing']);
