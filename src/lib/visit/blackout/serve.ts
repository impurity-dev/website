import type { Handles } from '#lib/core/messaging/channels';
import type { Blackout } from './blackout-game';
import type { FightCommands, FightReplies } from './messages';

export const serveFight = (commands: Handles<FightCommands, FightReplies>, fight: Blackout) => {
    const off = [
        commands.handle('fight.proceed', () => fight.proceed()),
        commands.handle('fight.choose', ({ id }) => ({ chosen: fight.choose(id) })),
        commands.handle('fight.ask', () => fight.ask())
    ];
    return () => off.forEach((release) => release());
};
