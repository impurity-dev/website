import { describe, expect, it, vi } from 'vitest';
import { CommandBus } from './command-bus';
import { MessageLog } from './message-log';

vi.mock('#lib/core/runtime/logging');

type TestCommands = { open: { id: string } };

describe('CommandBus', () => {
    it('gives a command to its handler', () => {
        const bus = new CommandBus<TestCommands>();
        const handler = vi.fn();
        bus.handle('open', handler);

        expect(bus.dispatch('open', { id: 'a' })).toBe(true);

        expect(handler).toHaveBeenCalledWith({ id: 'a' });
    });

    it('allows only one handler per command', () => {
        const bus = new CommandBus<TestCommands>();
        bus.handle('open', vi.fn());

        expect(() => bus.handle('open', vi.fn())).toThrow('open already has a handler');
    });

    it('says no when nobody handles it, or the handler refuses', () => {
        const bus = new CommandBus<TestCommands>();
        expect(bus.dispatch('open', { id: 'a' })).toBe(false);

        bus.handle('open', () => false);

        expect(bus.dispatch('open', { id: 'a' })).toBe(false);
    });

    it('frees the command when its handler lets go, and only for that handler', () => {
        const bus = new CommandBus<TestCommands>();
        const release = bus.handle('open', vi.fn());
        release();
        const second = vi.fn();
        bus.handle('open', second);

        release();
        bus.dispatch('open', { id: 'b' });

        expect(second).toHaveBeenCalled();
    });
});

describe('CommandBus answers', () => {
    type Asks = { add: { a: number; b: number }; quiet: Record<string, never> };
    type Answers = { add: number };

    it('hands back what the handler answered', () => {
        const bus = new CommandBus<Asks, Answers>();
        bus.handle('add', ({ a, b }) => a + b);

        expect(bus.ask('add', { a: 2, b: 3 })).toBe(5);
        expect(bus.dispatch('add', { a: 1, b: 1 })).toBe(true);
    });

    it('has no answer when nobody handles it or it is refused', () => {
        const bus = new CommandBus<Asks, Answers>();
        expect(bus.ask('add', { a: 1, b: 1 })).toBeUndefined();

        bus.handle('add', () => false);

        expect(bus.ask('add', { a: 1, b: 1 })).toBeUndefined();
    });

    it('counts an answer of zero as an answer', () => {
        const bus = new CommandBus<Asks, Answers>();
        bus.handle('add', () => 0);

        expect(bus.ask('add', { a: 0, b: 0 })).toBe(0);
        expect(bus.dispatch('add', { a: 0, b: 0 })).toBe(true);
    });
});

describe('CommandBus owners', () => {
    it('logs who took each command, as they said they were', () => {
        const log = new MessageLog();
        const bus = new CommandBus<TestCommands>({ log });
        bus.as('door').handle('open', () => {});
        bus.dispatch('open', { id: 'a' }, 'street');
        expect(log.entries[0]).toMatchObject({ sender: 'street', status: 'ok', heardBy: ['door'] });
        const lone = new CommandBus<TestCommands>({ log });
        lone.dispatch('open', { id: 'a' });
        expect(log.entries[0]).toMatchObject({ status: 'nobody', heardBy: [] });
    });
});
