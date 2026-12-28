/**
 * A look over the shoulder, shot like a camera move (owner, 2026-12-17: not a whirl): the head eases round to something behind and goes back, on the
 * clock on the wall (the world may be slowed). Pure: how far round it is, moment by moment.
 */
export const GLANCE_BACK = {
    after: 0.5,
    round: 1.7,
    held: 1.4,
    back: 1.7,
    amount: 0.55
} as const;

/** How far round the head is held on one pouncing on you. */
export const POUNCE_HELD = 0.6;

/** How far round the head turns to what the deck is on: all the way, so the cursor rests on it. */
export const AIM_HELD = 1;

/** How far round the head turns in the look back at the mouth after you: further than a moment, short of the aim. */
export const LOOKBACK_HELD = 0.8;

/** How far round the head turns to one of the chase's moments (something bursting, flying past). */
export const MOMENT_HELD = 0.4;

const ease = (k: number) => {
    const t = Math.max(0, Math.min(1, k));
    return t * t * (3 - 2 * t);
};

/** How far round (0..1) `t` seconds in, or nothing once it is over. */
export const glanceAt = (t: number): number | undefined => {
    const { after, round, held, back, amount } = GLANCE_BACK;
    if (t >= after + round + held + back) return undefined;
    return amount * Math.min(ease((t - after) / round), 1 - ease((t - after - round - held) / back));
};
