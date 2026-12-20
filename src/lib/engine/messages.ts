/** What is said to and by the 3D world. */
export type WorldCommands = {
    /** Drop any trip or arrival and stand in `realm` at once (the admin map's jumps). */
    'world.reset': { realm: string };
    /** Take the camera to a location. Handled by the viewport. */
    'world.travel': { from: string; to: string };
    /** The way into the world: the voxel tunnel, then the world built round you. */
    'world.warpIn': Record<string, never>;
    /** Take a short step where you stand, or turn on the spot. Handled by the viewport. */
    'world.step': { way: 'forward' | 'back' | 'left' | 'right' };
    'world.turn': { way: 'left' | 'right' | 'around' };
    /** Do with the head what was just typed. */
    'world.gesture': { name: import('./cameras/gesture-name').GestureName };
};

export type WorldEvents = {
    /** The 3D world is up, or has given up: either way nothing more is coming. */
    'world.ready': Record<string, never>;
    /** The viewer has turned their head onto something: this is the command for it. */
    'world.regarded': { command: string | undefined };
    /** The processes in sight that may be killed, by PID, the nearest first. */
    'world.targets': { pids: readonly number[] };
    /** A destination was clicked or tapped. */
    'world.picked': { to: string };
    /** A cinematic flight to `to` has started. */
    /** `portal` is set on a trip through a door: going in, or coming out. */
    'world.travelling': { to: string; duration: number; portal?: 'in' | 'out' };
    /** Lightning has struck in the sky overhead: its thunder follows. */
    'world.lightning': Record<string, never>;
    /** The camera has arrived at `to`. */
    'world.arrived': { to: string };
    /** A realm is now the one shown (`hub`: it is the city): where the visitor is looked at it from. */
    'world.shown': { realm: import('./scene/realm').Realm; hub: boolean };
    /** The arrival's cinematic takes the camera (`playing`), or hands it back. */
    'world.cinema': { playing: boolean };
};
