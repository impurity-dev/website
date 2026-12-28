/**
 * VESPER and ORIN above you in the chase (owner, 2026-12-26: "the 2 helpers from the safe room above us,
 * shooting their lasers at things coming at us, cinematically"). They keep pace ahead and to each side, up
 * in the air, and fire at what is thrown at you: a laser is a sequence (it is aimed, it fires, it fades), not
 * a flash. They only ever light it up: whether it hits you is still down to you. Pure: where they hover and what
 * each laser is doing at a moment.
 */
import type { Rgb } from '#lib/content/locations';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { dressed, type Look } from '#lib/engine/voxels/figures/person';
import { CHASED } from '#lib/visit/street/folk/turned';

export const CREW_WHO = ['vesper', 'orin'] as const;
export type CrewWho = (typeof CREW_WHO)[number];

/**
 * Each: the side they hover on (-1 left, 1 right), their colour (the crew's own: VESPER amber, ORIN cyan), how
 * they look (a hood; a cap) and how many seconds before a thing reaches you they begin to aim at it.
 */
export const CREW: Readonly<Record<CrewWho, { side: -1 | 1; tint: Rgb; look: Look; aimAt: number }>> = {
    vesper: { side: -1, tint: [1, 0.62, 0.2], look: dressed(0.31, { head: 'hood', lit: true }), aimAt: 2.2 },
    orin: { side: 1, tint: [0.2, 0.8, 1], look: dressed(0.67, { head: 'cap', lit: true, height: 1.06 }), aimAt: 1.5 }
};

/** How far ahead of you, aside and above they keep, and how far they bob. Above the view's top: never in the way. */
export const KEEP = { ahead: 16, aside: 13, above: 15, bob: 0.6 } as const;

/** Where one of them hovers, and which way they face, with your eyes at `eye` looking toward `gaze`, `time` seconds in. */
export const crewAt = (who: CrewWho, eye: Vec3Tuple, gaze: Vec3Tuple | undefined, time: number): { at: Vec3Tuple; facing: [number, number] } => {
    const dx = gaze ? gaze[0] - eye[0] : 0;
    const dz = gaze ? gaze[2] - eye[2] : 1;
    const length = Math.hypot(dx, dz) || 1;
    const ahead: [number, number] = [dx / length, dz / length];
    // looking along `ahead` with y up, to your right is (z, -x)
    const right: [number, number] = [ahead[1], -ahead[0]];
    const { side } = CREW[who];
    const bob = KEEP.bob * Math.sin(time * 1.3 + side * 1.7);
    return {
        at: [eye[0] + ahead[0] * KEEP.ahead + right[0] * side * KEEP.aside, eye[1] + KEEP.above + bob, eye[2] + ahead[1] * KEEP.ahead + right[1] * side * KEEP.aside],
        facing: ahead
    };
};

/** The faint line a helper holds down the way they advise: how wide it lands, and how bright. */
export const POINTER = { radius: 1.6, power: 0.3 } as const;

/** Seconds each beat of a laser takes (`laser.ts` is its machine), and how wide it is at full. */
export const LASER = { aim: 0.45, fire: 0.4, fade: 0.5, radius: 1.5 } as const;

/** A laser is drawn over-bright, so the bloom takes it and it reads against the red city (owner, 2026-12-28: "their lasers need to be more visible"). */
export const LASER_GAIN = 2.2;

/** Seconds into one's laser at a thing `left` seconds from reaching you (negative: it has not begun). */
export const laserTime = (who: CrewWho, left: number) => CREW[who].aimAt - left;

/** How far over its target the first laser aims while it is only aimed, then settles on it: VESPER makes a show of missing. */
export const missed = (who: CrewWho, t: number) => (who === 'vesper' ? 2.4 * Math.max(0, 1 - t / (LASER.aim + LASER.fire * 0.5)) : 0);

/** Where each of them points, of the ways on offer: the aim of the way each advises (`tones`: who points down it). Nothing: they hold their fire on you. */
export const crewPoints = (
    ways: readonly string[] | undefined,
    tones: Readonly<Partial<Record<string, readonly string[]>>>,
    aims: Readonly<Record<string, Vec3Tuple>>
): Partial<Record<CrewWho, Vec3Tuple>> => {
    const out: Partial<Record<CrewWho, Vec3Tuple>> = {};
    for (const way of ways ?? []) for (const who of CREW_WHO) if (aims[way] && tones[way]?.includes(who)) out[who] = aims[way];
    return out;
};

/**
 * They clear the way as well as cover you (owner, 2026-12-27: "the same attacks we are doing, from above, to help us; use it
 * occasionally"): every `gap` seconds (first after `first`; owner, 2026-12-28: more, the street is too busy) one of them, in turn, takes a person ahead of you in view, between
 * `near` and `far` away, with a laser, and they dissolve. Only what is in front of you: a beam is never fired at what you cannot see (`SEEN`).
 */
export const CLEAR = { first: 1.5, gap: [1.4, 2.6], near: 12, far: 80 } as const;

/** How many radians off the way you look a laser may be and still be drawn (never one behind your back). */
export const SEEN = 0.1;

/** Whether they are seen: in the chase, on its runs, and not at the cliff (they fall behind before the fall). */
export const crewOn = (shown: boolean, at: string | undefined) => shown && CHASED.includes(at ?? '') && at !== 'cliff';
