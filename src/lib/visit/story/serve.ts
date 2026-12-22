import type { Handles } from '#lib/core/messaging/channels';
import type { OpeningCommands, OpeningReplies } from './messages';
import type { Story } from './story';

export const serveOpening = (commands: Handles<OpeningCommands, OpeningReplies>, story: Story) => {
    const off = [
        commands.handle('opening.input', ({ line, unseen, via }) => story.command(line, unseen, via)),
        commands.handle('opening.dismissTip', () => story.dismissTip()),
        commands.handle('opening.remark', ({ who, text }) => story.remark(who, text)),
        commands.handle('opening.where', () => story.where())
    ];
    return () => off.forEach((release) => release());
};
