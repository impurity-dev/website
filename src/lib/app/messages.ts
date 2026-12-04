/**
 * Everything said across the experience, put together from what each part says.
 *
 * A **command** is an instruction. Exactly one part handles it, and may refuse it.
 * Named for what to do: `area.verb`.
 *
 * An **event** is a fact about what has happened or is happening. Any number may listen,
 * and none can refuse. Named for what happened: `area.happened`.
 */
import type { Atmosphere, Where } from './atmosphere';
import type { EventBus } from '$lib/core/messaging/bus';
import type { CommandBus } from '$lib/core/messaging/command-bus';
import type { WorldCommands, WorldEvents } from '$lib/engine/messages';
import type {
	OpeningCommands,
	OpeningEvents,
	OpeningReplies,
	StoryEvents
} from '$lib/features/opening';
import type { RewardCommands, RewardEvents, RewardId, RewardReplies } from '$lib/features/rewards';
import type { ShellCommands, ShellEvents } from '$lib/features/terminal';
import type { WatcherCommands, WatcherEvents, WatcherReplies } from '$lib/features/watcher';
import type { FightCommands, FightReplies } from '$lib/features/blackout';
import type { MapCommands } from '$lib/features/topology';
import type { CityCommands, CityEvents, CityReplies } from '$lib/features/city';
import type { HubCommands, HubEvents, HubReplies } from '$lib/features/hub';
import type { AmbushEvents } from '$lib/features/ambush';
import type { IntrusionEvents } from '$lib/features/intrusion';
import type { IdentityEvents } from '$lib/features/identity';

/** Handled by the director, which alone starts and stops scenes. */
export type SceneCommands = {
	/** Walk up to the last fight with what has been collected. */
	'scene.blackout': { held: readonly RewardId[] };
	/** Give up the fight. */
	'scene.leave': Record<string, never>;
	/** The shell is going somewhere itself, so any fight is over. */
	'scene.depart': Record<string, never>;
	/** Play the arrival cinematic. */
	'scene.cinematic': Record<string, never>;
	'scene.endCinematic': Record<string, never>;
	/** Through the monitor's glass into the grid: the break-in is over, the dive begins. */
	'scene.dive': Record<string, never>;
};

export type SceneEvents = {
	'scene.changed': { from: string; to: string };
	/** The mood of the visit moved on (`app/atmosphere.ts`): music and the world follow it. */
	/** `where`: while calm, out in the street or inside the arcade (each has its own music). */
	'atmosphere.changed': { from: Atmosphere; to: Atmosphere; where?: Where };
};

export type Commands = ShellCommands &
	WorldCommands &
	SceneCommands &
	WatcherCommands &
	OpeningCommands &
	FightCommands &
	MapCommands &
	CityCommands &
	HubCommands &
	RewardCommands;

/** What the commands that have an answer answer with. */
export type Replies = WatcherReplies &
	OpeningReplies &
	FightReplies &
	CityReplies &
	HubReplies &
	RewardReplies;

export type Events = ShellEvents &
	WorldEvents &
	SceneEvents &
	WatcherEvents &
	StoryEvents &
	OpeningEvents &
	CityEvents &
	HubEvents &
	AmbushEvents &
	RewardEvents &
	IntrusionEvents &
	IdentityEvents;

/** The two channels, passed around together. */
export type Messaging = {
	events: EventBus<Events>;
	commands: CommandBus<Commands, Replies>;
};
