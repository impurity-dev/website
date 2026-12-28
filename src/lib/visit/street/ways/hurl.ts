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
import { ENCOUNTER } from '#lib/visit/street/plunge/pack';
import { BUDGET } from './budget';
import { pointsOf, stretchSeconds } from './moves';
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
    /** A drone that flies in and fires: shoot it, or duck its bolt. */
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
export const DODGE_MOVES: Readonly<Record<Dodge, 'vault' | 'slide' | 'duck'>> = { jump: 'vault', duck: 'duck', slide: 'slide' };

/** How long a dodge plays: long enough to be seen as a sequence, inside the window it is made in (`HURL.window`). */
export const DODGE_SECONDS = 1.3;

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
    drone: 'a drone comes in out of the rain, and opens fire.',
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
const TWO_AFTER = BUDGET.hurls.longRun;

/**
 * Only the road legs throw things (owner, 2026-12-27: "jump/slide is only during road segments, so after the train or before the alley,
 * but not during the alley or on the train"): the street's first two legs and the last one. Never the alley run to the ladder, the climb,
 * the roofs, or the train's leg; nothing there is jumped or slid under.
 */
const ROAD_LEGS = ['chase1', 'chase2', 'chase7'] as const;
export const ROAD_WAYS = ROAD_LEGS.flatMap((id) => {
    const leg = LEGS.find((l) => l.id === id);
    return [...Object.keys(leg?.ways ?? {}), ...Object.keys(leg?.tools ?? {})] as ChaseWay[];
});
const ROAD = new Set<string>(ROAD_WAYS);

const seeded = (way: ChaseWay) => rng(7300 + CHASE_WAYS.indexOf(way) * 37);

/** One thing thrown, from a seeded draw. */
const draw = (random: () => number, id: number, share: number, kinds: readonly Exclude<HurlKind, 'object'>[]): Hurl => {
    const kind = kinds[Math.floor(random() * kinds.length)];
    const [low, high] = HURL.window;
    const side = (Math.floor(random() * 3) - 1) as -1 | 0 | 1;
    return { id, kind, word: HURL_KINDS[kind], share, tell: HURL.tell, window: low + (high - low) * random(), side };
};

/** Where a flight would run through something standing on the roof (`fx/hurl-clip.test.ts` finds them): thrown a little later in its run. */
const HELD_OFF: Readonly<Record<string, number>> = { 'gap:0': 0.06, 'gantry:0': 0.05 };

/** The things thrown on every way, by its word: at least one each, two on a long run. */
const HURLS: Readonly<Record<ChaseWay, readonly Hurl[]>> = tableOf(CHASE_WAYS, (way) => {
    const random = seeded(way);
    if (!ROAD.has(way)) return [];
    const seconds = stretchSeconds(way).reduce((a, b) => a + b, 0);
    // late in the run (owner, 2026-12-28: "too much time after the first jump and the next target"): the next leg's fight follows close behind it
    const shares = seconds > TWO_AFTER ? [0.3 + 0.1 * random(), 0.7 + 0.1 * random()] : [0.55 + 0.15 * random()];
    return shares.map((share, id) => draw(random, id, share + (HELD_OFF[`${way}:${id}`] ?? 0), KINDS));
});

const settled = new Map<ChaseWay, readonly Hurl[]>();

/**
 * The things thrown on a run of the way named `word`. A flier needs the room to stand off from you
 * (`STANDOFF`): on a run too short for that, a sign is torn off its wall in its place.
 */
export const hurlsOf = (word: ChaseWay): readonly Hurl[] => {
    let hurls = settled.get(word);
    if (!hurls) {
        hurls = HURLS[word].map((hurl) =>
            hurl.kind === 'drone' && flownOf(hurlPath(word, hurl)) < STANDOFF + FLIER.least + 1 ? { ...hurl, kind: 'sign', word: HURL_KINDS.sign } : hurl
        );
        settled.set(word, hurls);
    }
    return hurls;
};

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

/** How far ahead (along the way) it comes from, how far it flies on past, and how high each kind flies. */
const FROM = { ahead: 30, past: 18 } as const;
const HIGH: Readonly<Record<HurlKind, number>> = { car: 2.4, crate: 2.7, drone: 6.5, sign: 6, arm: 2.3, object: 5.5 };
/** The most a thing flies above the feet: the room a walker is kept (`town/clearance.ts`: over the eyes by 2, less a little). */
const CEILING = EYES + 1;
/** How far a thing may stray to the side of the line the feet take: inside the room a way keeps clear. */
const ASIDE = 0.4;

/**
 * Where it is thrown from, where it reaches you, and where it goes on to if it misses: in the world.
 * `route` is the line it flies, from `from` through `land` to `past`: the line the feet take
 * (owner, 2026-12-26: things thrown clipped through the buildings), so it flies only where the
 * way is kept clear, never straight across the city's walls.
 */
export type HurlPath = { from: Vec3Tuple; land: Vec3Tuple; past: Vec3Tuple; route: readonly Vec3Tuple[]; landed: number; offset: readonly [from: number, land: number] };

const along = (route: readonly Vec3Tuple[]) => {
    const marks = [0];
    for (let i = 1; i < route.length; i++) marks.push(marks[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][2] - route[i - 1][2]));
    return marks;
};

/** The path of a thing thrown, flying the `route` ahead of you to your feet (its `landed`th point) and on behind. */
const pathAt = (hurl: Hurl, route: readonly Vec3Tuple[], landed: number): HurlPath => {
    const feet = route[landed];
    const right: [number, number] = [0, 0];
    // a little to its side, inside the room kept clear
    const [fx, fz] = [route[landed - 1][0] - feet[0], route[landed - 1][2] - feet[2]];
    const flat = Math.hypot(fx, fz) || 1;
    right[0] = fz / flat;
    right[1] = -fx / flat;
    const bent = route.map((p, i) => {
        const k = i <= landed ? 1 - i / landed : 0;
        return [p[0] + right[0] * ASIDE * hurl.side * k, p[1], p[2] + right[1] * ASIDE * hurl.side * k] as Vec3Tuple;
    });
    const ground = feet[1] - STREET_FEET + FLOOR;
    const high = ground + HIGH[hurl.kind];
    const landAt = Math.min(high, feet[1] + EYES - 1) - feet[1];
    const fromAt = Math.min(high + 2 - ground + 1.1, CEILING);
    const lifted = (p: Vec3Tuple, up: number): Vec3Tuple => [p[0], p[1] + up, p[2]];
    return { from: lifted(bent[0], fromAt), land: lifted(bent[landed], landAt), past: lifted(bent[bent.length - 1], landAt), route: bent, landed, offset: [fromAt, landAt] };
};

/** The path of a thing thrown on the way named `word` (none: the first, as you stand where the street turned). */
export const hurlPath = (word: ChaseWay | undefined, hurl: Hurl): HurlPath => {
    if (!word) {
        const feet = streetPoint(STANDS.out, 0, STREET_FEET);
        const on = streetPoint(STANDS.out - 1, 0, STREET_FEET);
        const flat = Math.hypot(on[0] - feet[0], on[2] - feet[2]) || 1;
        const ahead = [(on[0] - feet[0]) / flat, (on[2] - feet[2]) / flat];
        const route = [FROM.ahead, 20, 10, 0, -FROM.past / 2, -FROM.past].map((d): Vec3Tuple => [feet[0] + ahead[0] * d, feet[1], feet[2] + ahead[1] * d]);
        return pathAt(hurl, route, 3);
    }
    const seconds = stretchSeconds(word).reduce((a, b) => a + b, 0);
    const t0 = seconds * hurl.share;
    // the line the feet take, from far enough ahead to a way past, one point every tenth of a second
    const there = (t: number): Vec3Tuple => feetOn(word, t);
    const ahead: Vec3Tuple[] = [];
    let length = 0;
    for (let t = t0; t <= seconds + 1e-9; t += 0.1) {
        const p = there(t);
        if (ahead.length) length += Math.hypot(p[0] - ahead[ahead.length - 1][0], p[2] - ahead[ahead.length - 1][2]);
        ahead.push(p);
        if (length >= FROM.ahead) break;
    }
    if (ahead.length < 2) ahead.push(there(Math.min(seconds, t0 + 0.1)));
    // behind: the way already run, and past its start straight on
    const behind: Vec3Tuple[] = [];
    let back = 0;
    for (let t = t0 - 0.1; back < FROM.past; t -= 0.1) {
        const p =
            t >= 0
                ? there(t)
                : (() => {
                      const [a, b] = [there(0), there(0.1)];
                      const flat = Math.hypot(a[0] - b[0], a[2] - b[2]) || 1;
                      const d = -t * 10 * 0.1 * 32;
                      return [a[0] + ((a[0] - b[0]) / flat) * d, a[1], a[2] + ((a[2] - b[2]) / flat) * d] as Vec3Tuple;
                  })();
        const last = behind.at(-1) ?? there(t0);
        back += Math.hypot(p[0] - last[0], p[2] - last[2]);
        behind.push(p);
        if (behind.length > 400) break;
    }
    const route = [...ahead.reverse(), ...behind];
    return pathAt(hurl, route, ahead.length - 1);
};

/** The point `k` (0 to 1 of the way, by length) along the stretch of `route` from `a` to `b`. */
const onRoute = (path: HurlPath, from: number, to: number, k: number): Vec3Tuple => {
    const marks = along(path.route);
    const want = marks[from] + (marks[to] - marks[from]) * Math.max(0, Math.min(1, k));
    let i = from;
    while (i < to - 1 && marks[i + 1] < want) i++;
    const span = marks[i + 1] - marks[i] || 1;
    const q = Math.max(0, Math.min(1, (want - marks[i]) / span));
    const [a, b] = [path.route[i], path.route[i + 1]];
    return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q];
};

/**
 * How a flier (a drone) attacks (owner, 2026-12-26: "flying things should come at us and shoot, and
 * we destroy them or avoid them"): it comes in down the way to `STANDOFF` from you, firing a bolt
 * as it arrives (half way through its time), then breaks off and climbs away. You shoot it, or
 * duck the bolt, which reaches you as the window ends.
 */
export const STANDOFF = ENCOUNTER.clear * 2;
const FLIER = { arrive: 0.5, climb: 7, least: 3 } as const;

/** How far along the route to your feet a point is (what the flier closes, in world units). */
const flownOf = (path: HurlPath) => along(path.route)[path.landed];

/** The point `distance` along the route from where it is thrown, and straight on past its start when negative. */
const routeAtDistance = (path: HurlPath, distance: number): Vec3Tuple => {
    const total = flownOf(path) || 1;
    if (distance >= 0) return onRoute(path, 0, path.landed, distance / total);
    const [a, b] = [path.route[0], path.route[1]];
    const flat = Math.hypot(a[0] - b[0], a[2] - b[2]) || 1;
    return [a[0] + ((a[0] - b[0]) / flat) * -distance, a[1], a[2] + ((a[2] - b[2]) / flat) * -distance];
};

/** Where a flier is `t` seconds after it was told: in to its standoff, out again climbing, away. */
const flierAt = (path: HurlPath, hurl: Hurl, t: number): Vec3Tuple => {
    const reach = hurl.tell + hurl.window;
    const total = flownOf(path);
    // how far it flies in, and at what pace (the same coming and going)
    const standoff = Math.max(FLIER.least, Math.min(total - STANDOFF, total * 0.9));
    const pace = standoff / (reach * FLIER.arrive);
    const run = Math.max(0, t) * pace;
    // (back no further than where it set out)
    const distance = Math.max(0, run <= standoff ? run : standoff - (run - standoff));
    const [x, y, z] = routeAtDistance(path, distance);
    const [from, land] = path.offset;
    const head = from + (land - from) * Math.min(1, Math.max(0, distance / (total || 1)));
    // climbing as it goes, once it has fired
    const rise = run <= standoff ? 0 : FLIER.climb * Math.min(1, (run - standoff) / (standoff * 1.2));
    // never above the room the way keeps clear
    return [x, y + Math.min(head + rise, Math.max(head, CEILING)), z];
};

/** The bolt a flier fires at you: where it is `t` seconds after the flier was told (none before it fires). */
export const boltAt = (path: HurlPath, hurl: Hurl, t: number): Vec3Tuple | undefined => {
    if (hurl.kind !== 'drone') return undefined;
    const reach = hurl.tell + hurl.window;
    const fired = reach * FLIER.arrive;
    if (t < fired) return undefined;
    const from = flierAt(path, hurl, fired);
    const k = (t - fired) / (reach - fired);
    return from.map((v, i) => v + (path.land[i] - v) * k) as Vec3Tuple;
};

/** How long a flier and its bolt are seen, as a share of the reach: it is gone just after the window ends, so it never flies where the way is not kept clear. */
export const FLIER_SEEN = 1.12;

/** How long anything else thrown is seen, as a share of its reach: once it has passed you it is behind your back and soon gone. */
export const THROWN_SEEN = 1.25;

/** When the bolt is fired, in seconds after the flier was told. */
export const firedAt = (hurl: Hurl) => (hurl.tell + hurl.window) * FLIER.arrive;

/** Where a thing thrown is `t` seconds after it was thrown: along its arc to you, then on past. */
export const hurlAt = (path: HurlPath, hurl: Hurl, t: number): Vec3Tuple => {
    if (hurl.kind === 'drone') return flierAt(path, hurl, t);
    const reach = hurl.tell + hurl.window;
    const k = Math.max(0, t / reach);
    if (k <= 1) {
        const [x, y, z] = onRoute(path, 0, path.landed, k);
        const [from, land] = path.offset;
        // the height above the feet: down from where it is thrown to where it reaches you, a hump between
        const arc = 3 * k * (1 - k);
        return [x, y + from + (land - from) * k + Math.min(arc, CEILING - Math.max(from, land)), z];
    }
    const [x, y, z] = onRoute(path, path.landed, path.route.length - 1, Math.min(1, (k - 1) / 0.6));
    return [x, y + path.offset[1], z];
};

/** The deck locks on slots: a thing thrown has one past every person's, by where it is thrown and its number. */
export const HURL_SLOT = 10_000;
const KEYS = [`-:${FIRST_HURL.id}`, ...CHASE_WAYS.flatMap((way) => hurlsOf(way).map((h) => `${way}:${h.id}`))];

/** The slot of the thing numbered `id` thrown on the way named `way` (none: the first). */
export const hurlSlot = (way: ChaseWay | undefined, id: number) => HURL_SLOT + KEYS.indexOf(`${way ?? '-'}:${id}`);

/** Whether a slot is a thing thrown, not a person. */
export const isHurlSlot = (slot: number) => slot >= HURL_SLOT;
