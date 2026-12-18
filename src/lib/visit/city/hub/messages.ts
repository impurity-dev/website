import type { None } from '#lib/core/messaging/channels';

export type HubCommands = {
    /** A command of the machine the city runs on (`mount`, `lsblk`, …), or `ls`/`cat` of its paths. */
    'hub.exec': { name: string; args: string[] };
    /** A little more help with what is in the way. */
    'hub.hint': None;
    /** Have the machine fix what is in the way, with a joke. */
    'hub.skip': None;
};

export type HubReplies = {
    'hub.exec': { lines: string[]; error?: string; said: string[] };
    'hub.hint': { lines: string[] };
    'hub.skip': { lines: string[] };
};

export type HubEvents = {
    /** The crew has something to say that was not asked for. */
    'hub.said': { lines: string[] };
    /** A command of the machine's own shell has been run. */
    'hub.worked': Record<string, never>;
    /** What was in the way is fixed: the way toward `toward` is coming up. */
    'hub.solved': { toward: string };
};
