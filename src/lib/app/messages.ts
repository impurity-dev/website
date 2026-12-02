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
import type { OpeningCommands, OpeningReplies, StoryEvents } from '$lib/features/opening';
import type { RewardCommands, RewardId, RewardReplies } from '$lib/features/rewards';
import type { SearchCommands, SearchEvents, SearchReplies } from '$lib/features/search';
import type { ShellCommands, ShellEvents } from '$lib/features/terminal';
import type { WatcherCommands, WatcherEvents, WatcherReplies } from '$lib/features/watcher';
import type { FightCommands, FightReplies } from '$lib/features/blackout';
import type { MapCommands } from '$lib/features/topology';
import type { CityCommands, CityEvents, CityReplies } from '$lib/features/city';
import type { HubCommands, HubEvents, HubReplies } from '$lib/features/hub';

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

export type Commands = ShellCommands &
	WorldCommands &
	SceneCommands &
	WatcherCommands &
	OpeningCommands &
	SearchCommands &
	FightCommands &
	MapCommands &
	CityCommands &
	HubCommands &
	RewardCommands;

/** What the commands that have an answer answer with. */
export type Replies = WatcherReplies &
	OpeningReplies &
	SearchReplies &
	FightReplies &
	CityReplies &
	HubReplies &
	RewardReplies;

export type Events = ShellEvents &
	WorldEvents &
	SceneEvents &
	WatcherEvents &
	StoryEvents &
	CityEvents &
	HubEvents &
	SearchEvents;

/** The two channels, passed around together. */
export type Messaging = {
	events: EventBus<Events>;
	commands: CommandBus<Commands, Replies>;
};
