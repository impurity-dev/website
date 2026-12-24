/**
 * Things hurled at you on a run of the chase (owner, 2026-12-21: "you run and dodge things hurled at
 * you by typing"): a car, a crate, a drone, a sign, a husk's arm, thrown from ahead or the side as
 * you run a way. Each kind is cleared by one word (`jump`, `duck`, `slide`), typed while it is told
 * and in its window; the dodge is a parkour move. Pure and seeded: what comes, when along the run,
 * from where, and the path it flies.
 */
import { rng } from '#lib/core/data/rng';
import { tableOf } from '#lib/core/data/table';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { EYES, FLOOR, STANDS, STREET_FEET, streetPoint } from '#lib/visit/street/layout';
import { pointsOf, stretchSeconds, type MoveKind } from './moves';
import { CHASE_WAYS, LEGS, type ChaseWay } from './street-chase';

/** The words that clear a thrown thing: one for each kind. Never a way of the chase, nor a shell verb. */
export const DODGES = ['jump', 'duck', 'slide'] as const;
export type Dodge = (typeof DODGES)[number];

/** What may be thrown at you, and the one word that clears each. */
export const HURL_KINDS = {
    /** A car tumbling along the road at your legs: over it. */
    car: 'jump',
    /** A crate bouncing in low: over it. */
    crate: 'jump',
    /** A drone diving at your head: under it. */
    drone: 'duck',
    /** A sign torn off its wall, spinning in at head height: under it. */
    sign: 'duck',
    /** A husk's arm swept across the way, knee high: under it, on the ground. */
    arm: 'slide',
    /** Something flung out of the dark at the shutter (plan 09): under it. */
    object: 'duck'
} as const satisfies Record<string, Dodge>;
export type HurlKind = keyof typeof HURL_KINDS;

/** The parkour move each dodge is: over it in a hop, or down low under it. */
export const DODGE_MOVES: Readonly<Record<Dodge, Extract<MoveKind, 'vault' | 'slide'>>> = { jump: 'vault', duck: 'slide', slide: 'slide' };

/** How long the move of a dodge takes. */
export const DODGE_SECONDS = 0.55;

/**
 * The clock of a hurl, on the wall's: how long it is told (seen, heard, its word shown) before its
 * window, the window's shortest and longest, and how fast the world runs meanwhile (slowed, so a
 * short run is not over before it lands; never under reduced motion, where none is thrown).
 */
export const HURL = { tell: 1.5, window: [1.5, 2.5], pace: 0.15 } as const;

/** Where a thing thrown has got to: waiting its moment, told, open for its word, or over (cleared, hit, shot, gone past). */
export type HurlPhase = 'waiting' | 'telling' | 'open' | 'cleared' | 'hit' | 'shot' | 'gone';

/** One thing thrown on a run: what, its word, when (a share of the run), its clock, and the side it comes from. */
export type Hurl = {
    /** Its number on its run (the first's is 0). */
    id: number;
    kind: HurlKind;
    word: Dodge;
    /** How far through the run it comes (a share of the run's seconds). */
    share: number;
    tell: number;
    window: number;
    /** From ahead (0), the left (-1) or the right (1). */
    side: -1 | 0 | 1;
};

/** What is seen as each kind comes (drafts). */
export const HURL_SEEN: Readonly<Record<HurlKind, string>> = {
    car: 'a car comes tumbling down the road at your legs, end over end.',
    crate: 'a crate comes bouncing in low, straight at you.',
    drone: 'a drone drops out of the rain, diving at your head.',
    sign: 'a sign tears off its wall and comes spinning in at head height.',
    arm: 'an arm as long as the street sweeps across the way, knee high.',
    object: 'something comes out of the dark behind you, thrown hard.'
};

/** What is said as each word clears its thing, and as one lands. */
export const HURL_LINES = {
    cleared: {
        jump: 'you go up and over it. it tumbles on behind you.',
        duck: 'you drop under it. it goes over close enough to feel.',
        slide: 'you slide under it on the wet, and up again running.'
    },
    hit: 'it hits you. the world tips, and goes red.',
    error: 'it hit you.',
    shot: 'the deck takes it in the air. it comes apart before it reaches you.'
} as const;

const KINDS = Object.keys(HURL_KINDS).filter((k): k is Exclude<HurlKind, 'object'> => k !== 'object');

/** How long a run must be (seconds) to have a second thing thrown on it. */
const TWO_AFTER = 3;

/** The alley (leg 3's ways, owner 2026-12-24): closed in, nothing to jump over, so nothing that is jumped is thrown there. */
const ALLEY = new Set<string>(Object.keys(LEGS.find((leg) => leg.id === 'chase3')?.ways ?? {}));

const seeded = (way: ChaseWay) => rng(7300 + CHASE_WAYS.indexOf(way) * 37);

/** One thing thrown, from a seeded draw. */
const draw = (random: () => number, id: number, share: number, kinds: readonly Exclude<HurlKind, 'object'>[]): Hurl => {
    const kind = kinds[Math.floor(random() * kinds.length)];
    const [low, high] = HURL.window;
    const side = (Math.floor(random() * 3) - 1) as -1 | 0 | 1;
    return { id, kind, word: HURL_KINDS[kind], share, tell: HURL.tell, window: low + (high - low) * random(), side };
};

/** The things thrown on every way, by its word: at least one each, two on a long run. */
const HURLS: Readonly<Record<ChaseWay, readonly Hurl[]>> = tableOf(CHASE_WAYS, (way) => {
    const random = seeded(way);
    const seconds = stretchSeconds(way).reduce((a, b) => a + b, 0);
    const shares = seconds > TWO_AFTER ? [0.2 + 0.1 * random(), 0.6 + 0.1 * random()] : [0.3 + 0.2 * random()];
    return shares.map((share, id) => draw(random, id, share, ALLEY.has(way) ? KINDS.filter((k) => HURL_KINDS[k] !== 'jump') : KINDS));
});

/** The things thrown on a run of the way named `word`. */
export const hurlsOf = (word: ChaseWay): readonly Hurl[] => HURLS[word];

/**
 * The run into the first intersection (`RUN-1`): you stand where the street turned, and the first
 * thing comes at you before the ways are offered, on the leg's clock.
 */
export const FIRST_HURL: Hurl & { at: number } = { id: 0, kind: 'car', word: 'jump', share: 0, tell: HURL.tell, window: 2.2, side: 0, at: 0.8 };

/** Where the feet are `t` seconds into a run of the way named `word`. */
const feetOn = (word: ChaseWay, t: number): Vec3Tuple => {
    const points = pointsOf(word);
    const seconds = stretchSeconds(word);
    let left = Math.max(0, t);
    for (let i = 0; i < seconds.length; i++) {
        if (left <= seconds[i] || i === seconds.length - 1) {
            const k = Math.min(1, left / (seconds[i] || 1));
            return points[i].map((v, j) => v + (points[i + 1][j] - v) * k) as Vec3Tuple;
        }
        left -= seconds[i];
    }
    return points[points.length - 1];
};

/** How far ahead it comes from, how far out to the side, and how high each kind flies. */
const FROM = { ahead: 30, side: 11 } as const;
const HIGH: Readonly<Record<HurlKind, number>> = { car: 1.2, crate: 1.5, drone: 6.5, sign: 6, arm: 1, object: 5.5 };

/** Where it is thrown from, where it reaches you, and where it goes on to if it misses: in the world. */
export type HurlPath = { from: Vec3Tuple; land: Vec3Tuple; past: Vec3Tuple };

/** The path of a thing thrown at feet `feet` running toward `ahead` (a unit step on the ground). */
const pathAt = (hurl: Hurl, feet: Vec3Tuple, ahead: [number, number]): HurlPath => {
    const right: [number, number] = [ahead[1], -ahead[0]];
    const ground = feet[1] - STREET_FEET + FLOOR;
    const high = ground + HIGH[hurl.kind];
    const land: Vec3Tuple = [feet[0], Math.min(high, feet[1] + EYES - 1), feet[2]];
    const from: Vec3Tuple = [feet[0] + ahead[0] * FROM.ahead + right[0] * FROM.side * hurl.side, high + 2, feet[2] + ahead[1] * FROM.ahead + right[1] * FROM.side * hurl.side];
    const past = land.map((v, i) => v + (land[i] - from[i]) * 0.6) as Vec3Tuple;
    return { from, land, past };
};

/** The path of a thing thrown on the way named `word` (none: the first, as you stand where the street turned). */
export const hurlPath = (word: ChaseWay | undefined, hurl: Hurl): HurlPath => {
    if (!word) {
        const feet = streetPoint(STANDS.out, 0, STREET_FEET);
        const on = streetPoint(STANDS.out - 1, 0, STREET_FEET);
        return pathAt(hurl, feet, [on[0] - feet[0], on[2] - feet[2]]);
    }
    const seconds = stretchSeconds(word).reduce((a, b) => a + b, 0);
    const feet = feetOn(word, seconds * hurl.share);
    const on = feetOn(word, seconds * hurl.share + 0.2);
    const long = Math.hypot(on[0] - feet[0], on[2] - feet[2]) || 1;
    return pathAt(hurl, feet, [(on[0] - feet[0]) / long, (on[2] - feet[2]) / long]);
};

/** Where a thing thrown is `t` seconds after it was thrown: along its arc to you, then on past. */
export const hurlAt = (path: HurlPath, hurl: Hurl, t: number): Vec3Tuple => {
    const reach = hurl.tell + hurl.window;
    const k = Math.max(0, t / reach);
    if (k <= 1) {
        const arc = 3 * k * (1 - k);
        return [path.from[0] + (path.land[0] - path.from[0]) * k, path.from[1] + (path.land[1] - path.from[1]) * k + arc, path.from[2] + (path.land[2] - path.from[2]) * k];
    }
    const on = Math.min(1, (k - 1) / 0.6);
    return path.land.map((v, i) => v + (path.past[i] - v) * on) as Vec3Tuple;
};

/** The deck locks on slots: a thing thrown has one past every person's, by where it is thrown and its number. */
export const HURL_SLOT = 10_000;
const KEYS = [`-:${FIRST_HURL.id}`, ...CHASE_WAYS.flatMap((way) => hurlsOf(way).map((h) => `${way}:${h.id}`))];

/** The slot of the thing numbered `id` thrown on the way named `way` (none: the first). */
export const hurlSlot = (way: ChaseWay | undefined, id: number) => HURL_SLOT + KEYS.indexOf(`${way ?? '-'}:${id}`);

/** Whether a slot is a thing thrown, not a person. */
export const isHurlSlot = (slot: number) => slot >= HURL_SLOT;
