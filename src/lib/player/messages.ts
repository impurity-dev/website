/** What the player says of itself, for whoever has charge of what it is leaving. */
export type PlayerEvents = {
    /** The camera is let go by a flight or by the arrival's cinematic: whatever held it ends. */
    'camera.left': { mode: 'jumping' | 'cinematic' };
    /** The street's walker passed a stand on its way to another (`bound`: none if it goes nowhere): the first walk keeps its marks by this. */
    'player.passed': { node: string; bound: string | undefined };
};
