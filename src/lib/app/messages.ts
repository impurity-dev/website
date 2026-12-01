/**
 * Everything said across the experience.
 *
 * A **command** is an instruction. Exactly one part handles it, and may refuse it.
 * Named for what to do: `area.verb`.
 *
 * An **event** is a fact about what has happened or is happening. Any number may listen,
 * and none can refuse. Named for what happened: `area.happened`.
 */
import type { RewardId } from '$lib/features/rewards/rewards';
import type { HuntEvent } from '$lib/features/search/hunt';
import type { StoryEvent } from '$lib/features/opening/story';
import type { WatcherEvent } from '$lib/features/watcher/watcher';
import type { CommandBus } from '$lib/core/messaging/command-bus';
import type { EventBus } from '$lib/core/messaging/bus';

export type Commands = {
	/** Run this as though the visitor typed it. Handled by the terminal. */
	'shell.run': { command: string };
	/** Take the camera to a location. Handled by the viewport. */
	'world.travel': { from: string; to: string };

	// the rest are handled by the director, which alone starts and stops scenes

	/** Search a district for its door. */
	'scene.search': { realm: string };
	/** Walk up to the last fight with what has been collected. */
	'scene.blackout': { held: readonly RewardId[] };
	/** Give up a search or a fight; a search walks you back to the hub. */
	'scene.leave': Record<string, never>;
	/** The shell is going somewhere itself, so any search or fight is over. */
	'scene.depart': Record<string, never>;
	/** Play the arrival cinematic. */
	'scene.cinematic': Record<string, never>;
	'scene.endCinematic': Record<string, never>;
};

export type Events = {
	/** The destination being typed, if any, and how surely (0..1). */
	'shell.aimed': { to: string | undefined; strength: number };
	/** The directory being looked at, and a file being read there. */
	'shell.viewed': { dir: string; file: string | undefined };
	/** The shell picked these paths out. */
	'shell.pinged': { paths: string[] };
	/** The 3D world is up, or has given up: either way nothing more is coming. */
	'world.ready': Record<string, never>;
	/** A destination was clicked or tapped. */
	'world.picked': { to: string };
	/** A cinematic flight to `to` has started. */
	'world.travelling': { to: string; duration: number };
	/** The camera has arrived at `to`. */
	'world.arrived': { to: string };
	'scene.changed': { from: string; to: string };
	'watcher.acted': { what: WatcherEvent };
	'story.advanced': { what: StoryEvent };
	'search.reported': HuntEvent;
	/** One of the cluster's services was killed from the prompt. */
	'service.killed': { index: number };
};

/** The two channels, passed around together. */
export type Messaging = {
	events: EventBus<Events>;
	commands: CommandBus<Commands>;
};
