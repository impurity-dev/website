import type { Printed, WristPage } from './deck';

export type WristCommands = {
    /** Bring the wrist deck up, at a page of it. */
    'wrist.look': { page?: WristPage };
    /** Let it down. */
    'wrist.away': Record<string, never>;
};

export type WristEvents = {
    'wrist.changed': { raised: boolean };
    /** A line the terminal printed: the deck keeps it on its feed. */
    'terminal.printed': { kind: Printed; text: string };
};
