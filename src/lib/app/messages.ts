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
import type { Target } from './jump';
import type { EventBus } from '$lib/core/messaging/bus';
import type { CommandBus } from '$lib/core/messaging/command-bus';
import type { WorldCommands, WorldEvents } from '$lib/engine/messages';
import type { OpeningCommands, OpeningEvents, OpeningReplies, StoryEvents } from '$lib/visit/story';
import type { RewardCommands, RewardEvents, RewardId, RewardReplies } from '$lib/kit/rewards';
import type { ShellCommands, ShellEvents } from '$lib/kit/shell';
import type { WatcherCommands, WatcherEvents, WatcherReplies } from '$lib/kit/watcher';
import type { FightCommands, FightReplies } from '$lib/visit/blackout';
import type { MapCommands } from '$lib/sims/topology';
import type { CityCommands, CityEvents, CityReplies } from '$lib/visit/city/realm';
import type { HubCommands, HubEvents, HubReplies } from '$lib/visit/city/hub';
import type { AmbushEvents } from '$lib/visit/city/ambush';
import type { IntrusionEvents } from '$lib/visit/breakin';
import type { IdentityEvents } from '$lib/kit/identity';
import type { ArcadeEvents } from '$lib/visit/arcade';
import type { WristCommands, WristEvents } from '$lib/kit/wrist';

/** Handled by the director, which alone starts and stops scenes. */
export type SceneCommands = {
	/** Start afresh at any point of the visit (the admin map). */
	'scene.jump': { to: Target };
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
	'atmosphere.changed': { from: Atmosphere; to: Atmosphere; where?: Where; track?: number };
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
	RewardCommands &
	WristCommands;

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
	ArcadeEvents &
	OpeningEvents &
	CityEvents &
	HubEvents &
	AmbushEvents &
	RewardEvents &
	IntrusionEvents &
	IdentityEvents &
	WristEvents;

/** The two channels, passed around together. */
export type Messaging = {
	events: EventBus<Events>;
	commands: CommandBus<Commands, Replies>;
};
