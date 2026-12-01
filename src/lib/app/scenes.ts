/**
 * The scenes of the world, as data: what is on screen in each, so the page does not have
 * to work it out. (What runs in a scene is its machine, a child of it in the director.)
 */

export type Scene = 'waiting' | 'opening' | 'explore' | 'search' | 'blackout' | 'cinematic';

export type Panel = 'comms' | 'search' | 'blackout';

export type SceneSpec = {
	/** What the Watcher lays over the world. */
	watched: boolean;
	/** Alias, signal and portrait. */
	hud: boolean;
	panel: Panel | undefined;
	/** What has been collected, once the opening is over. */
	collection: boolean;
	/** It needs the whole screen of a phone. */
	crowded: boolean;
};

const PLAIN = {
	watched: true,
	hud: true,
	panel: 'comms',
	collection: false,
	crowded: false
} as const;

export const SCENES: Record<Scene, SceneSpec> = {
	/** The world is still loading: the shell already works. */
	waiting: PLAIN,
	/** The Watcher only acts the part the story gives it. */
	opening: PLAIN,
	explore: { ...PLAIN, collection: true },
	search: { ...PLAIN, panel: 'search', crowded: true },
	blackout: { ...PLAIN, panel: 'blackout', hud: false, crowded: true },
	cinematic: {
		watched: false,
		hud: false,
		panel: undefined,
		collection: false,
		crowded: false
	}
};
