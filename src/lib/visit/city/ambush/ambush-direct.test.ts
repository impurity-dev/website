import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '#lib/core/messaging/bus';
import { CommandBus } from '#lib/core/messaging/command-bus';
import type { Avatar, CityCommands, CityEvents, CityReplies } from '#lib/visit/city/metropolis/index';
import type { WatcherCommands, WatcherEvents, WatcherReplies } from '#lib/kit/watcher';
import { AmbushDirector } from './ambush-direct';
import type { AmbushEvents } from './messages';

const setup = (started = true) => {
    const events = new EventBus<AmbushEvents & WatcherEvents & CityEvents>();
    const commands = new CommandBus<CityCommands & WatcherCommands, CityReplies & WatcherReplies>();
    const asked: unknown[] = [];
    commands.handle('watcher.ambush', (a) => (asked.push(a), { started }));
    commands.handle('city.hold', () => {});
    commands.handle('city.knockback', () => ({ to: 'plaza:harbour' }) as never);
    const heard: string[] = [];
    events.on('ambush.struck', ({ by }) => heard.push(`struck:${by}`));
    events.on('ambush.said', ({ lines }) => heard.push(`said:${lines.join()}`));
    const body = { node: undefined, state: 'idle', at: [0, 0, 0] } as unknown as Avatar;
    const director = new AmbushDirector({ channels: { events, commands } as never, body, options: {} as never });
    return { director, events, commands, heard, asked, body };
};

describe('AmbushDirector', () => {
    it('makes its ambushes, joined to the world', () => {
        const { director } = setup();

        expect(director.ambush).toBeDefined();
        expect(typeof director.off).toBe('function');
    });

    it('lets time pass for the body without a challenge to wait on', () => {
        const { director } = setup();

        expect(() => director.tick(0.1, () => false)).not.toThrow();
    });

    it('stops hearing how the Watcher’s challenges came out once let go', () => {
        const { director, events } = setup();
        const outcome = vi.spyOn(director.ambush, 'outcome');
        events.emit('watcher.acted', { what: 'evaded' });
        events.emit('watcher.acted', { what: 'stirring' });
        expect(outcome.mock.calls).toEqual([['evaded']]);
        director.off();
        events.emit('watcher.acted', { what: 'seen' });

        expect(outcome).toHaveBeenCalledTimes(1);
    });

    it('takes an evasion, an escape or being seen as how it ended, and nothing else', () => {
        const { director, events } = setup();
        const outcome = vi.spyOn(director.ambush, 'outcome');
        for (const what of ['evaded', 'escaped', 'seen', 'intercept', 'traced'] as const) events.emit('watcher.acted', { what });

        expect(outcome.mock.calls.map(([what]) => what)).toEqual(['evaded', 'escaped', 'seen']);
    });
});
