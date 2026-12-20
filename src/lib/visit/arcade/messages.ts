import type { Tell } from '#lib/visit/arcade/play/tells';

/** What the arcade tells the world (the story passes them on as it hears them from the floor). */
export type ArcadeEvents = {
    /** Something a little too knowing was seen (`tells.ts`): the world, sound and log answer. */
    'arcade.glimpsed': { tell: Tell };
    /** Something hidden was noticed by looking twice (`hidden.ts`). */
    'arcade.noticed': { hidden: string };
    /** A kart made a lap: confetti shoots at the line, and the room cheers (the sound answers). */
    'arcade.lapped': { kart: number };
};
