/** What is said to and by the 3D world. */
export type WorldCommands = {
	/** Drop any trip or arrival and stand in `realm` at once (the admin map's jumps). */
	'world.reset': { realm: string };
	/** Take the camera to a location. Handled by the viewport. */
	'world.travel': { from: string; to: string };
	/** Take a short step where you stand, or turn on the spot. Handled by the viewport. */
	/** Make the world anew round the camera, out of nothing: the arrival from the dive. */
	'world.materialise': Record<string, never>;
	'world.step': { way: 'forward' | 'back' | 'left' | 'right' };
	'world.turn': { way: 'left' | 'right' | 'around' };
	/** Do with the head what was just typed. */
	'world.gesture': { name: import('./cameras/gesture').GestureName };
};

export type WorldEvents = {
	/** The 3D world is up, or has given up: either way nothing more is coming. */
	'world.ready': Record<string, never>;
	/** The viewer has turned their head onto something: this is the command for it. */
	'world.regarded': { command: string | undefined };
	/** A destination was clicked or tapped. */
	'world.picked': { to: string };
	/** A cinematic flight to `to` has started. */
	/** `portal` is set on a trip through a door: going in, or coming out. */
	'world.travelling': { to: string; duration: number; portal?: 'in' | 'out' };
	/** The camera has arrived at `to`. */
	'world.arrived': { to: string };
};
