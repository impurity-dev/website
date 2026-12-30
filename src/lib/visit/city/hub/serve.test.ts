import { describe, expect, it, vi } from 'vitest';
import { CommandBus } from '#lib/core/messaging/command-bus';
import { EventBus } from '#lib/core/messaging/bus';
import type { Hub } from './hub';
import type { HubCommands, HubEvents, HubReplies } from './messages';
import { serveHub } from './serve';

const setup = () => {
    const said: ((lines: string[]) => void)[] = [];
    const solved: ((toward: string) => void)[] = [];
    const hub = {
        exec: vi.fn(() => ({ lines: ['a'], error: 'e', said: undefined })),
        hint: vi.fn(() => ['h']),
        skip: vi.fn(() => ['s']),
        onSaid: (f: (lines: string[]) => void) => (said.push(f), () => {}),
        onSolved: (f: (toward: string) => void) => (solved.push(f), () => {})
    };
    const commands = new CommandBus<HubCommands, HubReplies>();
    const events = new EventBus<HubEvents>();
    const heard: string[] = [];
    events.on('hub.worked', () => heard.push('worked'));
    events.on('hub.said', ({ lines }) => heard.push(`said:${lines.join()}`));
    events.on('hub.solved', ({ toward }) => heard.push(`solved:${toward}`));
    const stop = serveHub(commands, events.as('test'), hub as unknown as Hub);
    return { hub, commands, heard, said, solved, stop };
};

describe('serveHub', () => {
    it('runs a command of the hub, answers with what it said, and announces that it worked', () => {
        const { commands, heard, hub } = setup();

        expect(commands.ask('hub.exec', { name: 'ls', args: ['x'] })).toEqual({ lines: ['a'], error: 'e', said: [] });
        expect(hub.exec).toHaveBeenCalledWith('ls', ['x']);
        expect(heard).toEqual(['worked']);
    });

    it('answers a hint and a skip with their lines', () => {
        const { commands } = setup();

        expect(commands.ask('hub.hint', {})).toEqual({ lines: ['h'] });
        expect(commands.ask('hub.skip', {})).toEqual({ lines: ['s'] });
    });

    it('announces what the hub says and what it has solved', () => {
        const { said, solved, heard } = setup();
        said[0](['x', 'y']);
        solved[0]('lift');

        expect(heard).toEqual(['said:x,y', 'solved:lift']);
    });

    it('stops answering once let go', () => {
        const { commands, stop } = setup();
        stop();

        expect(commands.dispatch('hub.hint', {})).toBe(false);
    });
});
