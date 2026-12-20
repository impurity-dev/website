/**
 * What has happened to the street by each beat of the opening, kept for the rest of it: on
 * the way out of the arcade its doors shut behind you, the dome camera over them has turned
 * to you and 見 is lit a little wrong (the street's tell); a few paces on, the sign nearest
 * the tower dims toward red. Each holds steady once it has happened: nothing flickers between.
 * Pure.
 */
import { ARCADE } from '#lib/visit/street/layout';
import { LOOK_AT } from '#lib/visit/street/buildings/stands';
import type { Sign, SignId } from '#lib/visit/street/signage/street-signs';
import { SIGNS } from '#lib/visit/street/signage/street-signs';

export type Marks = {
    shut: boolean;
    watched: boolean;
    stirred: boolean;
};

const NONE: Marks = { shut: false, watched: false, stirred: false };

/** The beats before anything has happened to the street: arriving, wandering it, and inside the arcade. */
const UNTOUCHED = ['ride', 'platform', 'roam', 'arcade'];

/** The street's marks at `beat` (none: the opening is not running). */
export const marksAt = (beat: string | undefined): Marks => {
    if (!beat || UNTOUCHED.includes(beat)) return NONE;
    const seen = { ...NONE, shut: true, watched: true };
    if (beat === 'leave' || beat === 'stare') return seen;
    return { ...seen, stirred: true };
};

/** The beats in which the arcade can be gone into. */
const ENTERABLE = ['ride', 'platform', 'roam', 'arcade'];

/** How near its front (along the street) the doors open to you, and how near they stay open. */
const NEAR = 16;
const THRESHOLD = 6;

/**
 * Whether the arcade's doors are shut, with the eyes `along` the street: they open as you come
 * up to them while it can be gone into, never shut on you, and stay shut once you have left.
 */
export const doorsShut = (beat: string | undefined, along: number) => {
    if (along > ARCADE.s - THRESHOLD) return false;
    if (!beat || !ENTERABLE.includes(beat)) return true;
    return along < ARCADE.s - NEAR;
};

/** The sign hung nearest the tower: the first to dim toward red when something stirs. */
export const NEAREST_TOWER: SignId = SIGNS.reduce(
    (near, sign) => {
        const d = Math.hypot(...sign.at.map((v, i) => v - LOOK_AT.eye[i]));
        return d < near.d ? { id: sign.id, d } : near;
    },
    { id: SIGNS[0].id, d: Infinity }
).id;

/** The arcade's own signs, which gutter when its doors shut. */
const ARCADE_SIGNS: Partial<Record<SignId, number>> = { nines: 0.35, 'nines-jp': 0.35, open: 0.08 };

/** How a sign is lit by now: how bright (0..1), how red, steady or not, and whether wrong. */
export type SignLight = {
    lit: number;
    anger: number;
    flicker: Sign['flicker'];
    wrong: boolean;
};

/** How `sign` is lit with these marks, where the change has reached it by `anger`. */
export const lightOf = (sign: Sign, marks: Marks, anger: number): SignLight => {
    const light: SignLight = { lit: 1, anger, flicker: sign.flicker, wrong: false };
    const gutter = ARCADE_SIGNS[sign.id];
    if (marks.shut && gutter !== undefined) {
        light.lit = gutter;
        light.flicker = undefined;
    }
    if (marks.watched && sign.id === 'see') {
        light.flicker = undefined;
        light.wrong = true;
    }
    if (marks.stirred && sign.id === NEAREST_TOWER) {
        light.anger = Math.max(anger, 0.6);
        light.lit = Math.min(light.lit, 0.7);
        light.flicker = undefined;
    }
    // the change itself is steady: a sign it has reached holds its red
    if (light.anger > 0) light.flicker = undefined;
    return light;
};
