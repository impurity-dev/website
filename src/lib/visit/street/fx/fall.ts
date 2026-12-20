/**
 * The fall (TUTORIAL 16.1, step 7): off the edge past the shutter and down into the chasm, the
 * city sinking round you. Three times something of it comes at you, and a word must be typed
 * before it lands (`QUICK`, the Watcher's challenge shape that QUORUM's vote taught): a slab of
 * the street thrown at you, a tentacle out of the chasm's wall, a block of the shutter's building
 * from above. Typed in time, you twist clear; missed or mistyped, it hits (signal lost, never
 * below a floor). Then a green portal opens under you (`RIFT`), a ring of voxels round a light,
 * and you go through. All of it on one clock from the beat `fall`; the camera's way down is
 * `fallingAt`, each attack's flight `attackAt`. Pure.
 */
import type { AttackId } from '#lib/content/attacks';
import type { Pose } from '#lib/engine/cameras/director';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { ALLEY, FALL_START, holdAt, LEG_SECONDS, PLUNGE_SECONDS, plungeFeet, plungeLook, plungeRoll } from '#lib/visit/street/plunge/plunge';
import { rng } from '#lib/core/data/rng';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { ACROSS, COARSE, FINE, FLOOR, EYES, STREET_FEET, streetPoint } from '#lib/visit/street/layout';

/** The eyes over the feet (as in `stands.ts`). */

/**
 * The fall's shape: a few strides off the edge (`run`, to `off` along the street), then down,
 * gathering speed (`g`) to a steady `speed`, drifting on (`drift`) toward the far side.
 */
export const FALL = { off: ALLEY.stop - 3, g: 12, speed: 12, drift: 2 } as const;

/** One of the fall's quick-time events: what to type, what comes, from when and for how long. */
export type Quick = {
    word: string;
    /** What comes: the fall's are `slab`, `lash` and `block` (drawn by the street), and `wave`, `drones` and `beam` by the causeway (`later/told`). */
    attack: AttackId;
    at: number;
    seconds: number;
    /** What is seen coming, said as it comes. */
    coming: string;
};

export const QUICK: readonly Quick[] = [
    {
        word: 'dodge',
        attack: 'slab',
        at: holdAt(0) + 0.2,
        seconds: 3,
        coming: 'you land on a slab of the street and run up it. at the top a piece of it tears loose and comes at you, end over end.'
    },
    {
        word: 'sudo kill -9 lash',
        attack: 'lash',
        at: holdAt(1) + 0.2,
        seconds: 3,
        coming: 'you land on a girder and run up it. the chasm wall grows a tentacle, and it reaches for you.'
    },
    {
        word: 'roll',
        attack: 'block',
        at: holdAt(2) + 0.2,
        seconds: 3,
        coming: 'you land on a block of the building that was behind the shutter and run up it. above you, another, falling faster than you.'
    }
];

/** Seconds of the beat `fall`: the last attack, and a moment after. */
export const FALL_SECONDS = PLUNGE_SECONDS;

/** The portal: how long it takes to open, and when (into the beat `through`) you reach it. */
export const RIFT = { forms: 1.4, reached: 2.6, radius: 9, below: 9 } as const;

/** Where the feet are `t` seconds into the fall, in `[u, y, s]` on the street's grid (`plunge.ts`). */
export const fallingFeet = (t: number): Vec3Tuple => plungeFeet(t).feet;

/** A point of the street's grid, `[u, y, s]`, in the world. */
const world = ([u, y, s]: Vec3Tuple): Vec3Tuple => streetPoint(s, u, y);

/** Where the eyes are `t` seconds into the fall (across both beats, `fall` and `through`), and what they look at. */
export const fallingAt = (t: number): Pose => {
    const { feet, phase } = plungeFeet(t);
    // running, the eyes rise and fall with each stride
    const bob = phase === 'alley' || phase === 'run' ? 0.25 * Math.abs(Math.sin(t * 9)) : 0;
    const eyes: Vec3Tuple = [feet[0], feet[1] + EYES + bob, feet[2]];
    return { position: world(eyes), target: world(plungeLook(t, eyes)) };
};

/** How far the head rolls `t` seconds into the fall (the teeter). */
export const fallingRoll = (t: number): number => plungeRoll(t);

/** Where the portal opens, on the street's grid: under you, where you will be when you reach it. */
export const riftGrid = (): Vec3Tuple => {
    const [u, y, s] = fallingFeet(FALL_SECONDS + RIFT.reached);
    return [u, y - RIFT.below + EYES, s];
};

/** Where the portal opens, in the world. */
export const riftAt = (): Vec3Tuple => world(riftGrid());

/** Where what the city throws is built, out of sight under the street's start (`HURL_Y` in the town shader is its height). */
export const HURL_REF: Vec3Tuple = [0, FLOOR - 20, 0];

/** The slab the city throws: a piece of its road, a painted stripe on it, broken concrete under. */
export const hurled = (blocks: Blocks) => {
    const [u0, y0, s0] = HURL_REF;
    for (let u = -3 + FINE / 2; u < 3; u += FINE)
        for (let s = -2.25 + FINE / 2; s < 2.25; s += FINE)
            for (const dy of [-FINE / 2, FINE / 2]) {
                // a ragged edge: some corners broken off
                if (Math.abs(u) > 2.2 && Math.abs(s) > 1.5 && (u * 7 + s * 3) % 2 > 1) continue;
                blocks.add(u0 + u, y0 + dy, s0 + s, FINE, Material.Hurl, 0.91, 0.5);
            }
};

/** The portal's ring: green cubes lying round where it opens, two deep, ragged, and shards round it. */
export const riftRing = (blocks: Blocks) => {
    const [cu, cy, cs] = riftGrid();
    const random = rng(77);
    const r = RIFT.radius;
    for (let u = -r - 1; u < r + 1; u += FINE)
        for (let s = -r - 1; s < r + 1; s += FINE) {
            const d = Math.hypot(u, s);
            if (d < r - 0.75 || d > r + 0.75) continue;
            blocks.add(cu + u, cy, cs + s, FINE, Material.Portal, random(), 0.5);
            blocks.add(cu + u, cy + FINE, cs + s, FINE, Material.Portal, random(), 0.5);
            if (random() < 0.3) blocks.add(cu + u, cy + FINE * 2, cs + s, FINE, Material.Portal, random(), 0.5);
        }
    for (let k = 0; k < 28; k++) {
        const angle = random() * Math.PI * 2;
        const d = r + 2 + random() * 3;
        blocks.add(cu + Math.cos(angle) * d, cy + (random() - 0.5) * 4, cs + Math.sin(angle) * d, COARSE, Material.Portal, random(), 0.5);
    }
};

/** How an attack went: dodged or hit, and when (seconds into the fall). */
export type Outcome = { how: 'dodge' | 'hit'; at: number };

/**
 * Where attack `i` is `t` seconds into the fall: its centre in the world, how far it has
 * turned over, and whether it is shown. It flies from where it starts to the eyes, arriving as
 * its time runs out; dodged, it veers past; once past or landed, it is gone.
 */
export const attackAt = (i: number, t: number, outcome: Outcome | undefined): { at: Vec3Tuple; spin: number; shown: boolean } => {
    const quick = QUICK[i];
    const end = outcome?.at ?? quick.at + quick.seconds;
    const k = (t - quick.at) / (end - quick.at);
    const eyes = fallingAt(Math.min(t, end)).position;
    // where it comes from: out of what is ahead of you, where you are looking, so you see it come
    const look = fallingAt(quick.at);
    const ahead = look.target.map((v, k) => v - look.position[k]);
    const far = Math.hypot(...ahead) || 1;
    const [dx, dy, dz] = ahead.map((v) => (v / far) * 45);
    const side = quick.attack === 'lash' ? -12 : quick.attack === 'slab' ? 12 : 0;
    const rise = quick.attack === 'block' ? 18 : 0;
    const from: Vec3Tuple = [eyes[0] + dx + ACROSS[0] * side, eyes[1] + dy + rise, eyes[2] + dz + ACROSS[1] * side];
    // dodged, it goes past you by a body's width
    const miss = outcome?.how === 'dodge' ? 7 : 0;
    const to: Vec3Tuple = [eyes[0] - ACROSS[0] * miss, eyes[1] - 2, eyes[2] - ACROSS[1] * miss];
    const past = outcome?.how === 'dodge' ? Math.max(0, t - end) * 30 : 0;
    const f = Math.min(1, Math.max(0, k));
    const at: Vec3Tuple = [from[0] + (to[0] - from[0]) * f - ACROSS[0] * past, from[1] + (to[1] - from[1]) * f - past, from[2] + (to[2] - from[2]) * f - ACROSS[1] * past];
    const shown = t >= quick.at && (outcome ? t < end + (outcome.how === 'dodge' ? 0.8 : 0.25) : t < end + 0.25);
    return { at, spin: (t - quick.at) * 3.1, shown };
};

/** What is falling with you in a leg of the fall. */
export type Falling = 'slats' | 'cars' | 'people' | 'blocks' | 'everything';

/**
 * The fall's legs, one clock: `from` (seconds into the fall), what the city sheds, how hard the
 * camera tumbles (0 to 1), and which `QUICK` event it holds. The legs run edge, chasm, maw, and
 * each holds one event, in the events' own order.
 */
export const FALL_LEGS: readonly {
    id: 'edge' | 'chasm' | 'maw';
    from: number;
    falling: Falling;
    tumble: number;
    quick: number;
}[] = [
    { id: 'edge', from: FALL_START, falling: 'cars', tumble: 0.2, quick: 0 },
    { id: 'chasm', from: FALL_START + LEG_SECONDS, falling: 'blocks', tumble: 0.5, quick: 1 },
    { id: 'maw', from: FALL_START + 2 * LEG_SECONDS, falling: 'everything', tumble: 0.8, quick: 2 }
];

/** The leg `t` seconds into the fall is in (`undefined` before it starts). */
export const legAt = (t: number) => FALL_LEGS.findLast((leg) => t >= leg.from);

/** Nothing falling is ever nearer the eyes than this (the lens's near plane, and some). */
export const FALL_CLEAR = 4;

/** Spinning voxels round you: how many in each leg (thicker toward the maw), and how far out. */
export const DEBRIS = {
    perLeg: [40, 90, 150],
    inner: 6,
    outer: 24,
    high: 70,
    speed: 26,
    /** The vortex: the funnel's narrowest share of its width (down below you), and turns of twist top to bottom. */
    funnel: 0.3,
    twist: 1.5
} as const;

/** A piece of what falls: where it is, how far it has turned, and its size. */
export type Piece = { at: Vec3Tuple; spin: number; size: number };

/** Pushed out of the eyes' clear space, along the line from the eyes. */
const clear = (at: Vec3Tuple, eyes: Vec3Tuple): Vec3Tuple => {
    const d = at.map((v, i) => v - eyes[i]);
    const far = Math.hypot(...d);
    if (far >= FALL_CLEAR) return at;
    const k = FALL_CLEAR / (far || 1);
    return d.map((v, i) => eyes[i] + (far ? v * k : i === 0 ? FALL_CLEAR : 0)) as Vec3Tuple;
};

/**
 * The swirl of voxels spinning down all round you `t` seconds into the fall: a helix that tightens
 * toward the maw as the fall goes on, each piece seeded by its number. Same every time; none inside
 * `FALL_CLEAR` of the eyes. `clock` is the swirl's own time (frozen for reduced motion).
 */
export const fallingDebris = (t: number, clock = t): Piece[] => {
    const leg = legAt(t);
    if (!leg) return [];
    const n = DEBRIS.perLeg[FALL_LEGS.indexOf(leg)];
    const eyes = fallingAt(t).position;
    const tight = 1 - 0.4 * Math.min(1, t / FALL_SECONDS);
    const pieces: Piece[] = [];
    for (let i = 0; i < n; i++) {
        const random = rng(1000 + i);
        const phase = random() * Math.PI * 2;
        const turns = 0.6 + random() * 0.8;
        const lane = random() * DEBRIS.high;
        // they sink past you faster than you fall, wrapping round the column of air
        const y = DEBRIS.high / 2 - ((lane + clock * DEBRIS.speed) % DEBRIS.high);
        // a funnel: narrowing as it goes down toward the maw, twisting tighter and faster the lower
        const depth = Math.max(0, -y / (DEBRIS.high / 2));
        const funnel = 1 - (1 - DEBRIS.funnel) * depth;
        const reach = (DEBRIS.inner + random() * (DEBRIS.outer - DEBRIS.inner)) * tight * funnel;
        const angle = phase + clock * turns * (1 + depth * 1.5) + (y / DEBRIS.high) * DEBRIS.twist * Math.PI * 2;
        pieces.push({
            at: clear([eyes[0] + Math.cos(angle) * reach, eyes[1] + y, eyes[2] + Math.sin(angle) * reach], eyes),
            spin: clock * (1 + random() * 3),
            size: random() < 0.15 ? 1 : 0.5
        });
    }
    return pieces;
};

/** What the city sheds into the fall, how many of each at most (the frame budget), and how big. */
export const BODIES = { car: 6, person: 10, block: 8 } as const;
export type BodyKind = keyof typeof BODIES;
const SIZE: Record<BodyKind, number> = { car: 3, person: 1.2, block: 2.2 };
/** Seconds a body takes from letting go to the maw. */
const DROP = 9;

/** The maw bodies fall into, in the world. */
const MAW: Vec3Tuple = [0, -300, -105];

/** One body of the city that falls: what, from where it lets go, and when (seconds into the fall). */
export type Body = { kind: BodyKind; from: Vec3Tuple; at: number };

/** Every body, seeded: the cars first (leg 1), the blocks (leg 2), the people throughout. */
export const FALL_BODIES: readonly Body[] = (() => {
    const random = rng(4242);
    const out: Body[] = [];
    const leg = (kind: BodyKind, n: number, from: number, span: number, sRange: [number, number]) => {
        for (let i = 0; i < n; i++) {
            const s = sRange[0] + random() * (sRange[1] - sRange[0]);
            const u = (random() - 0.5) * 8;
            out.push({
                kind,
                from: world([u, STREET_FEET + (kind === 'block' ? random() * 20 : 0), s]),
                at: from + (i / n) * span
            });
        }
    };
    leg('car', BODIES.car, FALL_START + 0.2, 4, [FALL.off - 6, FALL.off + 4]);
    leg('block', BODIES.block, FALL_START + LEG_SECONDS, 4.5, [FALL.off - 14, FALL.off - 2]);
    leg('person', BODIES.person, FALL_START + 1, 3 * LEG_SECONDS - 4, [FALL.off - 8, FALL.off + 2]);
    return out;
})();

/** Where a body is `t` seconds into the fall (accelerating to the maw), or `undefined` if not yet loose or swallowed. */
const bodyAt = (body: Body, t: number): Piece | undefined => {
    const k = (t - body.at) / DROP;
    if (k < 0 || k >= 1) return undefined;
    const e = k * k;
    const eyes = fallingAt(t).position;
    const at = body.from.map((v, i) => v + (MAW[i] - v) * e) as Vec3Tuple;
    return { at: clear(at, eyes), spin: t * 1.7 + body.at, size: SIZE[body.kind] };
};

/** Every body falling `t` seconds into the fall. */
export const fallingBodies = (t: number): (Piece & { kind: BodyKind })[] =>
    FALL_BODIES.flatMap((body) => {
        const piece = bodyAt(body, t);
        return piece ? [{ ...piece, kind: body.kind }] : [];
    });

/** How long, before an attack is thrown, its kind is seen falling beside you; and how big each is. */
const SIZES: Partial<Record<AttackId, number>> = { slab: 3, lash: 1.4, block: 5 };
export const COMPANION = { lead: 2.2, size: SIZES } as const;

/**
 * What is about to come at you, falling beside you in the stream: for each attack, a piece of its
 * kind that drifts down with you until `quick.at`, where it is exactly where the attack starts
 * (it takes over there, so what comes has been falling beside you all along).
 */
export const attackCompanions = (t: number): Piece[] =>
    QUICK.flatMap((quick, i) => {
        if (t < quick.at - COMPANION.lead || t >= quick.at) return [];
        const start = attackAt(i, quick.at, undefined).at;
        const eyesThen = fallingAt(quick.at).position;
        const eyes = fallingAt(t).position;
        const at = start.map((v, k) => v - eyesThen[k] + eyes[k]) as Vec3Tuple;
        return [{ at, spin: t * 3.1, size: COMPANION.size[quick.attack] ?? 2 }];
    });
