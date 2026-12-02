/** What is said to and by the 3D world. */
export type WorldCommands = {
	/** Take the camera to a location. Handled by the viewport. */
	'world.travel': { from: string; to: string };
};

export type WorldEvents = {
	/** The 3D world is up, or has given up: either way nothing more is coming. */
	'world.ready': Record<string, never>;
	/** A destination was clicked or tapped. */
	'world.picked': { to: string };
	/** A cinematic flight to `to` has started. */
	/** `portal` is set on a trip through a door: going in, or coming out. */
	'world.travelling': { to: string; duration: number; portal?: 'in' | 'out' };
	/** The camera has arrived at `to`. */
	'world.arrived': { to: string };
};
