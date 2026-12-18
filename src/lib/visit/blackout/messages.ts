import type { None } from '#lib/core/messaging/channels';

export type FightCommands = {
    /** Move on from the door, a briefing, a lost wave or a cleared one. */
    'fight.proceed': None;
    'fight.choose': { id: string };
    /** Ask for a hint. */
    'fight.ask': None;
};

export type FightReplies = {
    'fight.choose': { chosen: boolean };
};
