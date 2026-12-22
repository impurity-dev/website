/** What the street says of its first walk (`folk/walk.ts`), for the head and whoever else follows it. */
export type StreetEvents = {
    /** WINSLOW's line calls the head to something for a moment, as the locator names it, and the head comes back of itself. */
    'walk.called': { to: string };
    /** A voice of the crew says a line in the first walk (WINSLOW's: outside any beat's script). */
    'walk.spoke': { who: 'butler'; text: string };
};
