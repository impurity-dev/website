/**
 * The mouth that gnashes after you (plan 06, `MOUTH-*` in docs/machines/opening.md): how far behind
 * you it is (`gap`, a number the story owns), where that puts it on the street, and the blasts and
 * bites it makes of the street's cubes near it. Pure and seeded: the story moves the gap, the world
 * draws what is here.
 */
import { rng } from '#lib/core/data/rng';
import type { ChunkSpec } from '#lib/engine/effects/particles/debris';
import type { Cube } from '#lib/engine/effects/particles/shot-dissolve';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { HALF } from '#lib/visit/street/layout';
import { DESCENT, MOUTHS } from '#lib/visit/street/plunge/mouth';

export { DESCENT };

/** The mouth that pursues: the one over the arcade's doors. */
export const PURSUER = MOUTHS[1];

/**
 * The gap, in street units along it: where it starts, the nearest and the furthest it is let be
 * (it never catches you, never gives up), how fast it closes while you run (and `rush` times that once it is gaining on you,
 * after a hit, until you win a stretch back), and what a hit, a kill and a
 * clean dodge move it. A missed word never ends the visit.
 */
export const GAP = { start: 64, near: 40, far: 120, closing: 0.3, rush: 3, hit: 7, kill: 5, clean: 6 } as const;

/** The seconds it takes the mouth to open at the first sight, and a look back to play. */
export const MOUTH_TIMES = { opening: 2.6, look: 4.5, returning: 2.5 } as const;

/**
 * The look back at the turn into the alley (owner, 2026-12-26: "when we take a turn we should look
 * back to see the mouth eating past us in the road"): the mouth, where it was behind you, runs on
 * down the main street to `to` (a way past the junction) in the look's time, taking what is by it.
 */
export const PASS = { to: 10 } as const;

/** How far along its pass the mouth is, `since` seconds into the look back (0 to 1, quickening as it comes). */
const passed = (since: number) => {
    const k = Math.min(1, Math.max(0, since / MOUTH_TIMES.look));
    return k * k * (3 - 2 * k) * 0.35 + k ** 2.2 * 0.65;
};

/** Where on the street (`s`) the mouth is `since` seconds into its pass, having begun it at `from`. */
export const passAt = (from: number, since: number) => from + (PASS.to - from) * passed(since);

/**
 * The look back as you run (owner, 2026-12-27: "we should look back as we run at least once to see it"): once, `after` seconds into
 * the run of the chase with the mouth gnashing behind you, the head turns to it for `seconds`.
 */
export const GLANCE = { after: 4, seconds: 2.8 } as const;

/** The beats the mouth is drawn over the street in (it is out of sight from the alley's first moment on, once it has passed). */
export const SEEN_IN = ['seen', 'turned', 'chase1', 'chase2', 'chase3'] as const;

/**
 * It roars as it follows you (owner, 2026-12-28: "the mouth should be emitting some sort of sound"): the first `first` seconds after it is
 * behind you, then every `far` seconds when it is as far behind as it ever is, `near` when it is on your heels (`closeness` 0 to 1).
 */
export const ROAR = { first: 1.2, far: 7, near: 3.6 } as const;

/** Seconds from one roar to the next, it being `closeness` close. */
export const roarEvery = (closeness: number) => ROAR.far + (ROAR.near - ROAR.far) * Math.min(1, Math.max(0, closeness));

export const clampGap = (gap: number) => Math.min(GAP.far, Math.max(GAP.near, gap));

/** What moves the gap: a hit costs, a kill or a clean dodge buys back. */
export const gapAfter = (gap: number, move: 'hit' | 'kill' | 'clean') => clampGap(gap + { hit: -GAP.hit, kill: GAP.kill, clean: GAP.clean }[move]);

/** The gap `dt` seconds of a run on: it closes (never past `near`). */
export const gapClosed = (gap: number, dt: number) => clampGap(gap - GAP.closing * dt);

/** The nearest the mouth comes to the street's far end: past it the ways of the third leg rise (the alley, the ladder), and it is out of sight there anyway. */
export const PURSUIT_END = 92;

/**
 * How far along the street (`s`) the mouth is moved from over the arcade's doors, you being at
 * `playerS`: always behind you by the gap, never ahead of where it stood, never past `PURSUIT_END`.
 */
export const mouthShift = (playerS: number, gap: number) => Math.max(PURSUIT_END - PURSUER.at[2], Math.min(0, playerS + gap - PURSUER.at[2]));

/** How far lower than over the arcade's doors it hangs, having been moved `shift` along the street (0 or less). */
export const mouthDrop = (shift: number) => {
    const k = Math.min(1, Math.max(0, -shift / DESCENT.along));
    return -DESCENT.drop * k * k * (3 - 2 * k);
};

/** Where the mouth is on the street's grid, `[u, y, s]`, you being at `playerS`. */
export const mouthAt = (playerS: number, gap: number): Vec3Tuple => {
    const shift = mouthShift(playerS, gap);
    return [PURSUER.at[0], PURSUER.at[1] + mouthDrop(shift), PURSUER.at[2] + shift];
};

/** A bite it takes of the street: a blast of cubes, or a building's piece eaten. */
export type Bite = { id: number; at: Vec3Tuple; age: number; kind: 'blast' | 'eat' };

/** How often it bites (seconds), how long a bite lasts, how many at once at most, how far toward you from its mouth it reaches, and the least it leaves between a bite and you. */
export const BITE = { every: 1, life: 1.8, most: 4, reach: 9, clear: 14, per: 2, low: 3, high: 17, flash: 0.18 } as const;

/**
 * The bites on now, `clock` seconds into the pursuit with the mouth at `mouthS` and you at
 * `playerS`: a seeded schedule, never more than `BITE.most`, none in front of you.
 */
export const bitesAt = (clock: number, mouthS: number, playerS: number): Bite[] => {
    const first = Math.max(0, Math.floor((clock - BITE.life) / BITE.every) + 1);
    const out: Bite[] = [];
    for (let slot = first; slot * BITE.every <= clock; slot++) {
        const random = rng(7000 + slot);
        for (let i = 0; i < BITE.per; i++) {
            const kind = random() < 0.5 ? 'blast' : 'eat';
            const s = mouthS - random() * BITE.reach;
            const u = (random() * 2 - 1) * (HALF - 2);
            const y = BITE.low + random() * (BITE.high - BITE.low);
            // nothing is bitten in front of you, or on top of you
            if (s < playerS + BITE.clear) continue;
            out.push({ id: slot * BITE.per + i, at: [u, y, s], age: clock - slot * BITE.every, kind });
        }
    }
    return out.slice(-BITE.most);
};

/**
 * Buildings torn up and vortexed into its mouth (owner, 2026-12-27: "some should be vortexed into the mouth too", as the rest fall into
 * the abyss): every `every` seconds `count` pieces of the city by the road, between the mouth and you, are torn off (a piece of the
 * city dissolving where it stood) and their cubes spiral in `turns` times round the line to its mouth over `life` seconds, shrinking as they go in.
 */
export const VORTEX = { every: 6, count: 2, life: 3.4, cubes: 8, size: 1.7, turns: 1.5, reach: 24, near: 6 } as const;

/** A piece of the city being pulled in: which it is, where it stood (`[u, y, s]`), and how long it has been going. */
export type Pull = { id: number; from: Vec3Tuple; age: number };

/** The pieces pulled in `clock` seconds into the pursuit with the mouth at `mouthS` and you at `playerS`: seeded, never one on your side of `BITE.clear`. */
export const pullsAt = (clock: number, mouthS: number, playerS: number): Pull[] => {
    const out: Pull[] = [];
    for (let slot = Math.max(0, Math.floor((clock - VORTEX.life) / VORTEX.every)); slot * VORTEX.every <= clock; slot++) {
        for (let i = 0; i < VORTEX.count; i++) {
            const random = rng(9100 + slot * VORTEX.count + i);
            const side = random() < 0.5 ? -1 : 1;
            const from: Vec3Tuple = [side * (HALF + 3 + random() * 7), 3 + random() * 12, mouthS - VORTEX.near - random() * VORTEX.reach];
            const age = clock - (slot * VORTEX.every + i * 0.7);
            if (age < 0 || age > VORTEX.life || from[2] < playerS + BITE.clear) continue;
            out.push({ id: slot * VORTEX.count + i, from, age });
        }
    }
    return out;
};

/** The cubes of one piece being pulled in to `mouth`: a block that comes apart as it spirals in, smaller at the throat. */
export const pullChunks = ({ id, from, age }: Pull, mouth: Vec3Tuple): ChunkSpec[] => {
    const k = Math.min(1, Math.max(0, age / VORTEX.life));
    const pull = k * k * (3 - 2 * k);
    const [dx, dy, dz] = [mouth[0] - from[0], mouth[1] - from[1], mouth[2] - from[2]];
    const length = Math.hypot(dx, dy, dz) || 1;
    // two ways across the line from the piece to the mouth
    const axis: Vec3Tuple = [dx / length, dy / length, dz / length];
    const side: Vec3Tuple = Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const p1: Vec3Tuple = [axis[1] * side[2] - axis[2] * side[1], axis[2] * side[0] - axis[0] * side[2], axis[0] * side[1] - axis[1] * side[0]];
    const l1 = Math.hypot(...p1) || 1;
    const u = p1.map((v) => v / l1) as Vec3Tuple;
    const v: Vec3Tuple = [axis[1] * u[2] - axis[2] * u[1], axis[2] * u[0] - axis[0] * u[2], axis[0] * u[1] - axis[1] * u[0]];
    const random = rng(id * 53 + 11);
    return Array.from({ length: VORTEX.cubes }, (): ChunkSpec => {
        // its place in the block, which comes apart as it goes: the wider it starts the wider it swings
        const [r0, a0, lag] = [1 + random() * 5, random() * Math.PI * 2, random() * 0.25];
        const kk = Math.min(1, Math.max(0, (age / VORTEX.life - lag) / (1 - lag)));
        const eased = kk * kk * (3 - 2 * kk);
        const angle = a0 + VORTEX.turns * Math.PI * 2 * eased;
        const radius = r0 * (1 - eased) * (1 + 2 * Math.sin(Math.PI * eased));
        const along = eased * length;
        return {
            at: [0, 1, 2].map((i) => from[i] + axis[i] * along + (u[i] * Math.cos(angle) + v[i] * Math.sin(angle)) * radius) as Vec3Tuple,
            spin: age * (2 + random() * 5),
            size: VORTEX.size * (0.6 + random() * 0.6) * (1 - pull * pull * 0.9)
        };
    });
};

/** A blast's cubes `age` seconds in: a flash that shrinks at once, and cubes thrown out, falling and shrinking away. */
export const blastChunks = ({ id, at, age }: Pick<Bite, 'id' | 'at' | 'age'>): ChunkSpec[] => {
    if (age < 0 || age > BITE.life) return [];
    const random = rng(id * 31 + 5);
    const flash: ChunkSpec[] = age < BITE.flash ? [{ at, spin: 0, size: 5 * (1 - age / BITE.flash) }] : [];
    const cubes = Array.from({ length: 9 }, (): ChunkSpec => {
        const [a, b, speed] = [random() * Math.PI * 2, random() * 2 - 0.4, 3 + random() * 6];
        const k = age / BITE.life;
        return {
            at: [at[0] + Math.cos(a) * speed * age, at[1] + b * speed * age - 6 * age * age, at[2] + Math.sin(a) * speed * age],
            spin: age * (2 + random() * 5),
            size: 1.1 * (1 - k * k)
        };
    });
    return [...flash, ...cubes];
};

/** A piece of the city it eats: a block of cubes, taken from the top down (what `Dissolve` eats). */
export const eatenCubes = (id: number): Cube[] => {
    const random = rng(id * 17 + 3);
    const cubes: Cube[] = [];
    for (let x = -1; x <= 1; x++)
        for (let y = 0; y < 4; y++)
            for (let z = -1; z <= 1; z++) {
                if (random() < 0.25) continue;
                cubes.push({ at: [x * 1.4, y * 1.4, z * 1.4], reaches: Math.min(1, Math.max(0, (1 - y / 4) * 0.6 + random() * 0.4)), size: 1.5 });
            }
    return cubes;
};
