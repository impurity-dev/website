/** What the street says of its first walk (`folk/walk.ts`), for the head and whoever else follows it. */
export type StreetEvents = {
    /** WINSLOW's line calls the head to something for a moment, as the locator names it, and the head comes back of itself. */
    'walk.called': { to: string };
    /** A voice of the crew says a line in the first walk (WINSLOW's: outside any beat's script). */
    'walk.spoke': { who: 'butler'; text: string };
    /**
     * Something of the first walk is seen and felt: he looks round (`glare`), something draws you off (`away`), he is under the
     * next post, nearer (`step`, the `n`th of `of`), or someone glitches (`tear`). For the sounds and the panel.
     */
    /** The walk holds you on the man (the first and second alley), or lets go: the music drops out to a heart and dread. */
    'walk.held': { held: boolean };
    'walk.felt': { kind: 'glare' | 'away' | 'step' | 'tear' | 'knock'; n?: number; of?: number };
};
