/**
 * Your arms built in as they come into view, elbow to fingertips, each cube coming in as the
 * world's do (`come-in` chunk) but burning the deck's green, not the world's cyan; then the deck
 * powers on, its lamps lit one by one up the arm. Pure, and mirrored by the `arms` shaders (a
 * test keeps the numbers equal).
 */
import { BEAM_COLOUR } from '#lib/engine/effects/beam-colour';
import { BUILD } from '#lib/engine/effects/build';

/** How long each part takes, in seconds: the first time in a visit, and each time after. */
export const FORM = {
    full: { build: 1.1, boot: 1.2 },
    quick: { build: 0.35, boot: 0.4 }
} as const;

export type FormPace = keyof typeof FORM;

/** How far a cube may come in before or after its neighbours, so the front sparkles (seconds). */
export const FORM_JITTER = 0.06;

/** The green the arms are built in: the deck's own. */
export const FORM_GREEN = BEAM_COLOUR.hdr;

/** When the front reaches a cube `along` the arm (0 elbow .. 1 fingertips), at most. */
export const formedAt = (along: number, build: number) => along * build + FORM_JITTER;

/** How long a build takes, until its last cube is all there (its burn fades as the deck boots). */
export const formSeconds = (build: number) => formedAt(1, build) + BUILD.pop;

/** How far up the arm the boot has gone past a lamp before it is fully lit (it stutters on). */
export const LAMP_TAKES = 0.12;

/** How far up the arm the boot reaches, `since` seconds into it: past the last lamp at its end. */
export const powerAt = (since: number, boot: number) => Math.max(0, Math.min(1, since / boot)) * (1 + LAMP_TAKES);

/** Whether a lamp `along` the arm is fully lit, `power` into the deck's boot. */
export const litAt = (along: number, power: number) => power >= along + LAMP_TAKES;
