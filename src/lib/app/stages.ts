/**
 * The stages of the world, as data: what is on screen in each, so the page does not have
 * to work it out. (What runs in a stage is its machine, a child of it in the director.)
 */

export type Stage = 'waiting' | 'opening' | 'explore' | 'blackout' | 'cinematic';

export type Panel = 'comms' | 'blackout';

export type StageSpec = {
    /** What the Watcher lays over the world. */
    watched: boolean;
    /** Alias, signal and portrait. */
    hud: boolean;
    panel: Panel | undefined;
    /** What has been collected, once the opening is over. */
    inventory: boolean;
    /** It needs the whole screen of a phone. */
    crowded: boolean;
};

const PLAIN = {
    watched: true,
    hud: true,
    panel: 'comms',
    inventory: false,
    crowded: false
} as const;

export const STAGES: Record<Stage, StageSpec> = {
    /** The world is still loading: the shell already works. */
    waiting: PLAIN,
    /** The Watcher only acts the part the story gives it. */
    opening: PLAIN,
    explore: { ...PLAIN, inventory: true },
    blackout: { ...PLAIN, panel: 'blackout', hud: false, crowded: true },
    cinematic: {
        watched: false,
        hud: false,
        panel: undefined,
        inventory: false,
        crowded: false
    }
};
