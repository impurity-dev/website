/**
 * What may be on the street at once (owner, 2026-12-26: "it is just too much in the street"). One table the
 * rules read, so the chase is thinned in one place: the pack that runs behind you, what is thrown on a run,
 * the fliers, the mouths and the one moment a leg. A test sweeps every way against it.
 */
export const BUDGET = {
    /** The tentacle people of the pack, and how many may be inside `PACK.crowd` of you. */
    pack: { many: 7, near: 1 },
    /** Things thrown at you: on a run (a second only on a long run), and at one time. */
    hurls: { perRun: 2, atOnce: 1, longRun: 6 },
    /** The drones that come in and shoot: at one time (VESPER and ORIN take the rest, `street/helpers`). */
    fliers: { atOnce: 1 },
    /** The mouths in play: the one that follows you (the shutter's is its own moment). */
    mouths: { atOnce: 1 },
    /** The street-wide moments (`fx/spectacle.ts`) a leg, never over a fight or a hurl. */
    moments: { perLeg: 1 }
} as const;
