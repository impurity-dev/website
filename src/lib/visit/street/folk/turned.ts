/**
 * The street's people as the city takes them: they stop and stare at you as you come out of the
 * arcade, twitch as it notices you, then glitch into tentacle people. Pure: figures, and how
 * each of them is at a given moment.
 */
import type { Figure, FigurePart, Joint, Stance } from '#lib/engine/voxels/figures/jointed-figures';
import { J, LEG, type Look, type Person } from '#lib/engine/voxels/figures/person';
import { Material, type MaterialId } from '#lib/engine/voxels/town';
import { LEGS } from '#lib/visit/street/ways/street-chase';

/** The change: how long it takes anyone, and over how long they begin, each in their moment. */
export const TURNING = { seconds: 1.6, spread: 1.4 } as const;

/** The beats you are chased in: the pack is after you. */
export const CHASED: readonly string[] = [...LEGS.map((l) => l.id), 'cliff'];

/** The beats in which everyone out is watching you. */
export const WATCHING: readonly string[] = ['leave', 'stare', 'stir', 'notice', 'seen', 'turned', ...CHASED];

/** The beats between being noticed and turning, when a cube of them jumps now and then. */
export const TWITCHING: readonly string[] = ['stir', 'notice', 'seen'];

/** How far changed someone is `clock` seconds into the turn, and how hard they are glitching. */
export const turnedAt = (seed: number, clock: number | undefined, steady = false) => {
    if (clock === undefined) return { turn: 0, glitch: 0 };
    if (steady) return { turn: 1, glitch: 0 };
    const k = Math.max(0, Math.min(1, (clock - seed * TURNING.spread) / TURNING.seconds));
    return { turn: k, glitch: Math.sin(Math.PI * k) };
};

/** A jolt now and then, before the change. */
export const twitch = (seed: number, time: number) => (Math.sin(time * 3.1 + seed * 40) > 0.94 ? 0.4 : 0);

/** The tentacles: where each is rooted `[ahead, up, right]` in cubes, which way it hangs, and its rest bend. */
const TENTACLES = [
    { root: [0, 12.5, -2.55], up: -1, rest: [1.2, 0.35, 0.35, 0.3] },
    { root: [0, 12.5, 2.55], up: -1, rest: [0.9, 0.4, 0.4, 0.35] },
    { root: [-0.5, 13, -1], up: 1, rest: [-0.5, 0.3, 0.55, 0.4] },
    { root: [-0.5, 13, 1], up: 1, rest: [0.35, -0.5, -0.5, -0.4] },
    { root: [-1.6, 11, -1.5], up: -1, rest: [-1.4, -0.35, -0.4, -0.35] },
    { root: [-1.6, 11, 1.5], up: -1, rest: [-1.1, -0.45, -0.35, -0.4] }
] as const;
type Tentacle = (typeof TENTACLES)[number] | { readonly root: readonly number[]; readonly up: number; readonly rest: readonly number[] };

/**
 * No two of the pack are alike (owner, 2026-12-26: they should look better): four forms, by the
 * person's seed. A halo of thin tentacles risen from the head; a slit mouth down the chest with
 * teeth and eyes; two more pairs of long arms; a hump of eyes on the back.
 */
export const FORMS = ['halo', 'maw', 'arms', 'hump'] as const;
export type Form = (typeof FORMS)[number];
export const formOf = (seed: number): Form => FORMS[Math.floor((seed * 4) % 4)];

const EXTRA: Readonly<Partial<Record<Form, readonly Tentacle[]>>> = {
    halo: [
        { root: [-0.5, 16.8, -1.2], up: 1, rest: [0.6, 0.45, 0.4, 0.35] },
        { root: [-0.5, 16.8, 1.2], up: 1, rest: [0.5, 0.4, 0.45, 0.4] },
        { root: [0.7, 17, 0], up: 1, rest: [-0.4, 0.35, 0.4, 0.45] },
        { root: [-1.3, 17, -0.4], up: 1, rest: [0.9, 0.5, 0.35, 0.3] },
        { root: [-1.3, 17, 0.4], up: 1, rest: [0.8, 0.45, 0.4, 0.35] }
    ],
    arms: [
        { root: [0, 12, -2.9], up: -1, rest: [0.5, 0.3, 0.35, 0.3] },
        { root: [0, 12, 2.9], up: -1, rest: [0.6, 0.35, 0.3, 0.3] },
        { root: [-1, 13.6, -2.4], up: 1, rest: [-0.9, 0.2, 0.45, 0.35] },
        { root: [-1, 13.6, 2.4], up: 1, rest: [-1, 0.25, 0.4, 0.3] }
    ]
};

/** All the tentacles of the person of `seed`: the six they all have, and their form's own. */
const tentaclesOf = (seed: number): readonly Tentacle[] => [...TENTACLES, ...(EXTRA[formOf(seed)] ?? [])];

/**
 * Joints to a tentacle, and cubes to a joint (owner, 2026-12-28: "too many rigid voxels"): a joint bends two cubes, not four, so a
 * tentacle curls and whips along its whole length. A `rest` bend is written for four stretches; each is shared by `SEGMENTS / 4` joints.
 */
export const SEGMENTS = 8;
const CUBES = 2;
const STRETCHES = 4;
/** How thick one is at its root, in cubes, and how much it thins with each. */
const FAT = 1.5;
const THINNING = 0.05;

/**
 * No two of them alike (seeded by the person): how many of the six tentacles show, how thick and
 * tapering, how far they curl, whether the tips are pale, and how many eyes open on them.
 */
export const EYES_MOST = 5;
export const variety = (seed: number) => {
    const r = (n: number) => (Math.sin(seed * 12.9898 * (n + 1) + n * 78.233) * 43758.5453) % 1;
    const [a, b, c, d, e] = [0, 1, 2, 3, 4].map((n) => Math.abs(r(n)));
    return {
        /** Of the six, how many show (4 to 6). */
        count: 4 + Math.floor(a * 2.999),
        fat: 1.1 + b * 0.8,
        thinning: 0.03 + c * 0.05,
        curl: 0.6 + d * 1.0,
        /** The joint (of `SEGMENTS`) from which the tentacle runs pale; `SEGMENTS`: none. */
        pale: (2 + Math.floor(e * 3)) * (SEGMENTS / STRETCHES),
        /** Eyes on the tips and shoulders, besides those of the head. */
        eyes: Math.min(EYES_MOST, 1 + Math.floor(((a + c) % 1) * EYES_MOST))
    };
};

/** How thick the `n`th cube of a tentacle is, in cubes. */
const fatAt = (n: number, fat = FAT, thinning = THINNING) => Math.max(0.5, fat - n * thinning);

/** The parts of a person that are lost to the change: their head and arms. */
const lost = ({ joint }: FigurePart) => joint === J.neck || joint === J.armL || joint === J.armR || joint === J.elbowL || joint === J.elbowR;

/** `figure` with what it will become built in, none of it showing until its stance turns. */
export const turnedFigure = (figure: Figure, look: Look): Figure => {
    const size = (LEG / 7) * look.height;
    const parts: FigurePart[] = figure.parts.map((p) => (lost(p) ? { ...p, form: 'human' } : p));
    const joints: Joint[] = [...figure.joints];
    const cube = ([a, u, r]: readonly number[], material: MaterialId, joint: number | undefined, fat = 1) =>
        parts.push({
            at: [a * size, u * size, r * size],
            size: [size * fat, size * fat, size * fat],
            material,
            joint,
            form: 'monster'
        });
    // eyes lit, while it is a person and has them on you
    for (const r of [-0.7, 0.7])
        parts.push({
            at: [1.6 * size, 14.4 * size, r * size],
            size: [0.4 * size, 0.55 * size, 0.7 * size],
            material: Material.Amber,
            joint: J.neck,
            form: 'stare'
        });
    // the head, split down the middle, an eye in each half, the dark in between
    for (const side of [-1, 1]) {
        for (const a of [-1, 0, 1]) for (const u of [13.5, 14.5, 15.5, 16.5]) cube([a, u, side * (u > 14 ? 1.9 : 1.1)], Material.Skin, J.neck);
        cube([1.9, 15.5, side * 1.9], Material.Watching, J.neck);
    }
    for (const u of [13.5, 14.5]) cube([0, u, 0], Material.Gloom, J.neck, 1.4);
    const v = variety(look.seed);
    let eyes = 0;
    const form = formOf(look.seed);
    const tentacles = tentaclesOf(look.seed);
    tentacles.forEach(({ root, up }, t) => {
        const [a, u, r] = root;
        // a tentacle left out still has its joints (the writhe is the same), only no cubes
        const shown = t < v.count || t >= TENTACLES.length;
        let parent: number | undefined;
        // each cube sits against the last, never inside it: a thick one beside a thin one reads as a slab
        let reach = 0;
        for (let s = 0; s < SEGMENTS; s++) {
            const joint = joints.length;
            joints.push({
                pivot: [a * size, (u + up * reach) * size, r * size],
                axis: 'pitch',
                parent
            });
            for (let c = 0; c < CUBES; c++) {
                const fat = fatAt(s * CUBES + c, v.fat, v.thinning);
                if (shown) cube([a, u + up * (reach + fat / 2), r], s >= v.pale ? Material.Skin : Material.Gloom, joint, fat);
                reach += fat;
            }
            parent = joint;
        }
        // an eye at the tip of some of them, looking at you
        // (a halo's every tentacle has its eye, looking at you)
        const own = t >= TENTACLES.length && form === 'halo';
        if (own || (shown && eyes < v.eyes && t % 2 === v.eyes % 2)) {
            eyes++;
            cube([a, u + up * (reach + 0.4), r], Material.Watching, parent, 0.9);
        }
    });
    // the form's own flesh: a slit mouth with teeth down the chest, or a hump of eyes on the back
    if (form === 'maw') {
        for (const u of [8.6, 9.6, 10.6, 11.6, 12.4]) {
            cube([1.9, u, 0], Material.Gloom, undefined, 1.2);
            // its teeth, a jagged row each side
            for (const side of [-1, 1]) cube([2, u + (side > 0 ? 0.5 : 0), side * 0.9], Material.Watching, undefined, 0.35);
        }
        for (const side of [-1, 1]) cube([1.9, 12.8, side * 1.6], Material.Watching, undefined, 0.8);
    }
    if (form === 'hump') {
        for (const r of [-1.2, 0, 1.2]) for (const u of [11.4, 12.6]) cube([-2, u, r], Material.Gloom, undefined, 1.4);
        for (const [u, r] of [
            [12.8, -1.2],
            [13.2, 0],
            [12.8, 1.2],
            [11.4, -0.6],
            [11.4, 0.6]
        ])
            cube([-2.9, u, r], Material.Watching, undefined, 0.7);
    }
    // the rest of its eyes on the shoulders
    for (let e = eyes; e < v.eyes; e++) cube([1.4, 12.2 + (e % 2) * 0.9, (e % 2 ? -1 : 1) * (2.4 + (e >> 1) * 0.5)], Material.Watching, J.neck, 0.7);
    return { ...figure, parts, joints };
};

/** `angles` with the tentacles writhing at `time`; `reach` (0..1) throws them forward. */
export const writhe = (figure: Figure, angles: readonly number[] = [], time: number, seed: number, reach = 0) => {
    const tentacles = tentaclesOf(seed);
    const first = figure.joints.length - tentacles.length * SEGMENTS;
    const out = Array.from({ length: first }, (_, i) => angles[i] ?? 0);
    const v = variety(seed);
    tentacles.forEach(({ rest, up }, t) => {
        for (let s = 0; s < SEGMENTS; s++)
            // each of the `SEGMENTS` joints takes its share of the stretch's bend, and the wave runs down the whole length
            out.push(
                (rest[Math.floor((s * STRETCHES) / SEGMENTS)] * v.curl + v.curl * 0.35 * Math.sin(time * 3.4 - s * 0.6 + t * 1.9 + seed * 20) * (STRETCHES / SEGMENTS) * 2) /
                    (SEGMENTS / STRETCHES) +
                    (s === 0 ? reach * 0.8 * (up < 0 ? 1 : -1) : 0)
            );
    });
    return out;
};

/** The furthest a head comes round to you. */
const NECK = 1.4;

/**
 * Someone staying put, turned to look at `eye` (the world), `k` (0..1) of the way: the head
 * first, and the body after it unless they sit.
 */
export const watching = (person: Person, stance: Stance, eye: readonly [x: number, z: number], k: number): Stance => {
    const [fx, fz] = stance.facing;
    const [dx, dz] = [eye[0] - stance.at[0], eye[1] - stance.at[2]];
    const off = Math.atan2(fx * dz - fz * dx, fx * dx + fz * dz);
    const body = person.pose === 'sit' ? 0 : off * Math.max(0, k * 2 - 1);
    const [c, s] = [Math.cos(body), Math.sin(body)];
    const angles = [...(stance.angles ?? [])];
    const neck = Math.max(-NECK, Math.min(NECK, off - body)) * Math.min(1, k * 2);
    angles[J.neck] = (angles[J.neck] ?? 0) * (1 - k) + neck;
    return { ...stance, angles, facing: [fx * c - fz * s, fz * c + fx * s] };
};
