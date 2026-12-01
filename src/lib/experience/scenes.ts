/**
 * The scenes of the world, as data: which clocks run in each and what is on screen. The
 * director reads the first and the page the second, so neither has to work it out.
 */

export type Scene = 'waiting' | 'opening' | 'explore' | 'search' | 'blackout' | 'cinematic';

/** The parts that live by the game's clock. */
export type Clock = 'story' | 'watcher' | 'search' | 'fight';

export type Panel = 'comms' | 'search' | 'blackout';

export type SceneSpec = {
	/** What time passes for. Anything not listed is frozen. */
	clocks: readonly Clock[];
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
	waiting: { ...PLAIN, clocks: ['story', 'watcher'] },
	/** The Watcher only acts the part the story gives it. */
	opening: { ...PLAIN, clocks: ['story'] },
	// the story's clock keeps the crew's tips from staying up for ever
	explore: { ...PLAIN, clocks: ['story', 'watcher'], collection: true },
	search: { ...PLAIN, clocks: ['search'], panel: 'search', crowded: true },
	blackout: { ...PLAIN, clocks: ['fight'], panel: 'blackout', hud: false, crowded: true },
	cinematic: {
		clocks: [],
		watched: false,
		hud: false,
		panel: undefined,
		collection: false,
		crowded: false
	}
};
