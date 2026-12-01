/**
 * Everything said across the experience, put together from what each part says.
 *
 * A **command** is an instruction. Exactly one part handles it, and may refuse it.
 * Named for what to do: `area.verb`.
 *
 * An **event** is a fact about what has happened or is happening. Any number may listen,
 * and none can refuse. Named for what happened: `area.happened`.
 */
import type { EventBus } from '$lib/core/messaging/bus';
import type { CommandBus } from '$lib/core/messaging/command-bus';
import type { WorldCommands, WorldEvents } from '$lib/engine/messages';
import type { StoryEvents } from '$lib/features/opening';
import type { RewardId } from '$lib/features/rewards';
import type { SearchEvents } from '$lib/features/search';
import type { ShellCommands, ShellEvents } from '$lib/features/terminal';
import type { WatcherEvents } from '$lib/features/watcher';

/** Handled by the director, which alone starts and stops scenes. */
export type SceneCommands = {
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

export type SceneEvents = {
	'scene.changed': { from: string; to: string };
};

export type Commands = ShellCommands & WorldCommands & SceneCommands;

export type Events = ShellEvents &
	WorldEvents &
	SceneEvents &
	WatcherEvents &
	StoryEvents &
	SearchEvents;

/** The two channels, passed around together. */
export type Messaging = {
	events: EventBus<Events>;
	commands: CommandBus<Commands>;
};
