import { describe, expect, it, vi } from 'vitest';
import { CommandBus } from '#lib/core/messaging/command-bus';
import type { OpeningCommands, OpeningReplies } from './messages';
import type { Story } from './story';
import { serveOpening } from './serve';

const setup = () => {
    const story = { command: vi.fn(() => ({ handled: true })), dismissTip: vi.fn(), where: vi.fn(() => 'safehouse') };
    const commands = new CommandBus<OpeningCommands, OpeningReplies>();
    const stop = serveOpening(commands, story as unknown as Story);
    return { story, commands, stop };
};

describe('serveOpening', () => {
    it('hands the lines typed during the opening to the story, with how they came', () => {
        const { story, commands } = setup();
        const reply = commands.ask('opening.input', { line: 'ls', unseen: true, via: 'tab' });

        expect(story.command).toHaveBeenCalledWith('ls', true, 'tab');
        expect(reply).toEqual({ handled: true });
    });

    it('puts the tip away, and says where the opening has you', () => {
        const { story, commands } = setup();
        commands.dispatch('opening.dismissTip', {});

        expect(story.dismissTip).toHaveBeenCalledOnce();
        expect(commands.ask('opening.where', {})).toBe('safehouse');
    });

    it('stops answering once let go', () => {
        const { commands, stop, story } = setup();
        stop();

        commands.dispatch('opening.dismissTip', {});
        expect(story.dismissTip).not.toHaveBeenCalled();
    });
});
