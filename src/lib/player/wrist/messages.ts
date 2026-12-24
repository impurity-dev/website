import type { Printed, WristPage } from './deck';

export type WristCommands = {
    /** Bring the wrist deck up, at a page of it. */
    'wrist.look': { page?: WristPage };
    /** Let it down. */
    'wrist.away': Record<string, never>;
};

export type WristEvents = {
    /** The deck went up or down, or turned to another page (`page`: the one it is on, when it is up). */
    'wrist.changed': { raised: boolean; page?: WristPage };
    /** A line the terminal printed: the deck keeps it on its feed. */
    'terminal.printed': { kind: Printed; text: string };
};
