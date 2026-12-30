/**
 * Everything said across the experience, put together from what each part says.
 *
 * A **command** is an instruction. Exactly one part handles it, and may refuse it.
 * Named for what to do: `area.verb`.
 *
 * An **event** is a fact about what has happened or is happening. Any number may listen,
 * and none can refuse. Named for what happened: `area.happened`.
 */
import { token } from '#lib/core/lifecycle/scope';
import type { Atmosphere, Where } from '#lib/app/audio/atmosphere';
import type { Target } from '#lib/app/game/jump';
import type { EventBus } from '#lib/core/messaging/bus';
import type { CommandBus } from '#lib/core/messaging/command-bus';
import type { CommandChannel, EventChannel } from '#lib/core/messaging/channels';
import type { MessageLog } from '#lib/core/messaging/message-log';
import type { WorldCommands, WorldEvents } from '#lib/engine/messages';
import type { OpeningCommands, OpeningEvents, OpeningReplies, StoryEvents } from '#lib/visit/story';
import type { RewardCommands, RewardEvents, RewardId, RewardReplies } from '#lib/kit/rewards';
import type { ShellCommands, ShellEvents } from '#lib/kit/shell';
import type { WatcherCommands, WatcherEvents, WatcherReplies } from '#lib/kit/watcher';
import type { FightCommands, FightReplies } from '#lib/visit/blackout';
import type { MapCommands } from '#lib/sims/topology';
import type { AmbushEvents, CityCommands, CityEvents, CityReplies, HubCommands, HubEvents, HubReplies, PlaceEvents } from '#lib/visit/city';
import type { IntrusionEvents } from '#lib/visit/breakin';
import type { IdentityEvents } from '#lib/kit/identity';
import type { ArcadeEvents } from '#lib/visit/arcade';
import type { WristCommands, WristEvents } from '#lib/player/wrist';
import type { PlayerEvents } from '#lib/player';
import type { StreetEvents } from '#lib/visit/street';
import type { AlertEvents } from '#lib/kit/alert';

/** Handled by the director, which alone starts and stops stages. */
type StageCommands = {
    /** Start afresh at any point of the visit (the admin map). */
    'stage.jump': { to: Target };
    /** Walk up to the last fight with what has been collected. */
    'stage.blackout': { held: readonly RewardId[] };
    /** Give up the fight. */
    'stage.leave': Record<string, never>;
    /** The shell is going somewhere itself, so any fight is over. */
    'stage.depart': Record<string, never>;
    /** Play the arrival cinematic. */
    'stage.cinematic': Record<string, never>;
    'stage.endCinematic': Record<string, never>;
    /** Through the monitor's glass into the grid: the break-in is over, the dive begins. */
    'stage.dive': Record<string, never>;
};

type StageEvents = {
    'stage.changed': { from: string; to: string };
    /** The mood of the visit moved on (`app/audio/atmosphere.ts`): music and the world follow it. */
    /** `where`: while calm, out in the street or inside the arcade (each has its own music). */
    'atmosphere.changed': { from: Atmosphere; to: Atmosphere; where?: Where; track?: number };
};

export type Commands = ShellCommands &
    WorldCommands &
    StageCommands &
    WatcherCommands &
    OpeningCommands &
    FightCommands &
    MapCommands &
    CityCommands &
    HubCommands &
    RewardCommands &
    WristCommands;

/** What the commands that have an answer answer with. */
export type Replies = WatcherReplies & OpeningReplies & FightReplies & CityReplies & HubReplies & RewardReplies;

export type Events = ShellEvents &
    WorldEvents &
    StageEvents &
    WatcherEvents &
    StoryEvents &
    ArcadeEvents &
    OpeningEvents &
    CityEvents &
    HubEvents &
    AmbushEvents &
    PlaceEvents &
    RewardEvents &
    IntrusionEvents &
    IdentityEvents &
    WristEvents &
    PlayerEvents &
    StreetEvents &
    AlertEvents;

/** The two channels, passed around together: the buses themselves, or one part's view of them. */
export type Messaging = {
    events: EventChannel<Events>;
    commands: CommandChannel<Commands, Replies>;
};

type MessagesProps = { events: EventBus<Events>; commands: CommandBus<Commands, Replies>; log: MessageLog };

/** The visit's buses. A part is handed `messages.as('<its unit>')`, so the log says who sent what. */
export class Messages {
    readonly events: EventBus<Events>;
    readonly commands: CommandBus<Commands, Replies>;
    /** Everything said on them, and by whom. */
    readonly log: MessageLog;

    constructor(props: MessagesProps) {
        this.log = props.log;
        this.events = props.events;
        this.commands = props.commands;
    }

    as = (sender: string): Messaging => ({ events: this.events.as(sender), commands: this.commands.as(sender) });
}

/** The visit's two channels: one pair per visit scope, handed to whatever talks over them. */
export const MESSAGES = token<Messages>('messages');

/** What was said on them, and by whom (`core/messaging/message-log.ts`); lives with the page, across visits. */
export const MESSAGE_LOG = token<MessageLog>('message-log');

/** What the Watcher's standing means for the city's journey and its ambushes, read live. */
export type Standing = { readonly ghost: boolean; readonly sheltered: boolean };
export const STANDING = token<Standing>('standing');
