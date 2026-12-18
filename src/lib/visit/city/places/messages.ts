export type PlaceEvents = {
    /** The fight at the end of a place is over: won (no reward), or lost (signal, and a landmark). */
    'place.fought': { place: string; won: boolean; signal: number; landmarks: number };
};
