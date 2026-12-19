import { describe, expect, it, vi } from 'vitest';
import { CommandBus } from '#lib/core/messaging/command-bus';
import type { WatcherCommands, WatcherReplies } from './messages';
import { serveWatcher } from './serve';
import type { Watcher } from './watcher';

const setup = () => {
    const watcher = {
        travel: vi.fn(() => true),
        arrive: vi.fn(),
        ambush: vi.fn(() => true),
        answer: vi.fn(() => 'evaded'),
        setGhost: vi.fn(),
        provoke: vi.fn(),
        dismiss: vi.fn(),
        script: vi.fn(),
        scare: vi.fn(),
        restore: vi.fn()
    };
    const commands = new CommandBus<WatcherCommands, WatcherReplies>();
    const stop = serveWatcher(commands, watcher as unknown as Watcher);
    return { watcher, commands, stop };
};

describe('serveWatcher', () => {
    it('answers a trip with whether it was intercepted, and a typed answer with the verdict', () => {
        const { commands } = setup();

        expect(commands.ask('watcher.travel', {})).toEqual({ intercepted: true });
        expect(commands.ask('watcher.answer', { text: 'go dark' })).toEqual({ verdict: 'evaded' });
        expect(commands.ask('watcher.ambush', {} as never)).toEqual({ started: true });
    });

    it('passes each command on to the Watcher with what it carried', () => {
        const { commands, watcher } = setup();
        commands.dispatch('watcher.ghost', { on: true });
        commands.dispatch('watcher.scare', { damage: 5, floor: 20 });
        commands.dispatch('watcher.script', { phase: 'stirring' } as never);
        for (const name of ['arrive', 'provoke', 'dismiss', 'restore'] as const) commands.dispatch(`watcher.${name}`, {});

        expect(watcher.setGhost).toHaveBeenCalledWith(true);
        expect(watcher.scare).toHaveBeenCalledWith(5, 20);
        expect(watcher.script).toHaveBeenCalledWith('stirring');
        expect([watcher.arrive, watcher.provoke, watcher.dismiss, watcher.restore].every((fn) => fn.mock.calls.length === 1)).toBe(true);
    });

    it('stops answering once let go', () => {
        const { commands, stop } = setup();
        stop();

        expect(commands.dispatch('watcher.provoke', {})).toBe(false);
    });
});
