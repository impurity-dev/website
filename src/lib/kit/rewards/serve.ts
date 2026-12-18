import type { Announces, Handles, Listens } from '#lib/core/messaging/channels';
import type { WorldEvents } from '#lib/engine/messages';
import type { ShellEvents } from '#lib/kit/shell';
import type { Collected } from './inventory';
import { asked, progressed, READY, taken } from './dialogue';
import type { RewardCommands, RewardEvents, RewardReplies } from './messages';
import type { Reward } from './rewards';

/** Takes on what may be asked about rewards, and has the crew talk the visitor through them. */
export const serveRewards = (
    commands: Handles<RewardCommands, RewardReplies>,
    events: Listens<WorldEvents & ShellEvents> & Announces<RewardEvents>,
    inventory: Collected,
    /** The crew has other things to say, as in the opening. */
    busy: () => boolean = () => false
) => {
    const say = (lines: string[]) => events.emit('rewards.said', { lines });
    /** The district the visitor has landed in. */
    let here: string | undefined;
    const announce = (reward: Reward | undefined) => {
        if (!reward) return;
        events.emit('rewards.taken', { id: reward.id });
        say(taken(reward, inventory.held().length));
    };
    const off = [
        events.on('world.arrived', ({ to }) => {
            here = to;
            const errand = inventory.errand(to);
            if (errand && !busy()) say([asked(errand), ...(errand.ready ? [READY] : [])]);
        }),
        events.on('shell.read', ({ paths }) => {
            const before = here ? inventory.errand(here) : undefined;
            inventory.note(paths);
            const after = here ? inventory.errand(here) : undefined;
            if (!before || !after || after.done === before.done) return;
            say([after.ready ? READY : progressed(after.done, after.need)]);
        }),
        commands.handle('rewards.take', ({ realm }) => {
            const taking = inventory.take(realm);
            announce(taking.reward);
            return taking;
        }),
        commands.handle('rewards.skip', ({ realm }) => {
            const reward = inventory.skip(realm);
            announce(reward);
            return { reward };
        })
    ];
    return () => off.forEach((release) => release());
};
