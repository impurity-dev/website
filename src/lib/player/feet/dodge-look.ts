/** What the head does through a dodge of something thrown at you (`CharacterController.dodge`). */

/** The moves a dodge is: over what is thrown, or under it. */
export type DodgeKind = 'vault' | 'slide';

/** How far up (or down) a dodge carries the eyes, `q` of the way through it: a hop over, or down low and up again. */
export const dodgeLift = (kind: DodgeKind, q: number) => {
    const k = Math.min(1, Math.max(0, q));
    return kind === 'vault' ? 2.6 * Math.sin(Math.PI * k) : -4.2 * smoothstep(k / 0.22) * (1 - smoothstep((k - 0.7) / 0.3));
};

const smoothstep = (x: number) => {
    const k = Math.min(1, Math.max(0, x));
    return k * k * (3 - 2 * k);
};

/**
 * Where the head points and tilts through a dodge: over it, the eyes look down at the thing passing
 * beneath; sliding, the head goes back and up a little and the world rolls, low on the wet ground.
 * `pitch` is how far the point looked at moves up (+) or down (-), `roll` the lean (radians).
 */
export const dodgeLook = (kind: DodgeKind, q: number) => {
    const k = Math.min(1, Math.max(0, q));
    if (kind === 'vault') return { pitch: -14 * Math.sin(Math.PI * Math.min(1, k * 1.15)) ** 2, roll: 0 };
    const low = smoothstep(k / 0.22) * (1 - smoothstep((k - 0.7) / 0.3));
    return { pitch: 5 * low, roll: -0.2 * low };
};
