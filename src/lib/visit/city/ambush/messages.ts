export type AmbushEvents = {
    /** The crew, or the walk itself, has something to say. */
    'ambush.said': { lines: string[] };
    /** Something on the way has struck: a challenge has begun. */
    'ambush.struck': { by: 'eye' | 'drone' };
};
