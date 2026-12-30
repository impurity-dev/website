import { describe, expect, it, vi } from 'vitest';
import { CommandBus } from './command-bus';
import { EventBus } from './bus';
import { MessageLog, UNKNOWN_SENDER } from './message-log';
import type { CommandChannel, EventChannel } from './channels';

vi.mock('#lib/core/runtime/logging');

type Events = { 'street.lit': number };
type Commands = { 'watcher.alert': { why: string } };

describe('MessageLog', () => {
    it('lists the newest first and keeps no more than its size', () => {
        const log = new MessageLog({ size: 2 });
        for (const name of ['a', 'b', 'c']) log.begin({ kind: 'event', name, sender: 's', payload: '1' });

        expect(log.entries.map((one) => one.name)).toEqual(['c', 'b']);
    });

    it('tells a watcher at each message and at clear, and stops when let go', () => {
        const log = new MessageLog();
        const seen = vi.fn();
        const off = log.watch(seen);
        log.begin({ kind: 'event', name: 'a', sender: 's', payload: '1' });
        log.clear();
        off();
        log.begin({ kind: 'event', name: 'b', sender: 's', payload: '1' });

        expect(seen).toHaveBeenCalledTimes(2);
        expect(log.entries).toHaveLength(1);
    });

    it('keeps the stack only of what the stack option names', () => {
        const log = new MessageLog();
        log.stacks = 'street.';
        log.begin({ kind: 'event', name: 'street.lit', sender: 's', payload: '1' });
        log.begin({ kind: 'event', name: 'shell.run', sender: 's', payload: '1' });

        expect(log.entries[1]?.stack).toContain('Error');
        expect(log.entries[0]?.stack).toBeUndefined();
    });
});

describe('who sent it', () => {
    it('logs an event by the part that sent it, and a bare emit as unknown', () => {
        const log = new MessageLog();
        const bus = new EventBus<Events>({ log });
        const heard = vi.fn();
        bus.on('street.lit', heard);
        bus.as('street').emit('street.lit', 3);
        bus.emit('street.lit', 4);

        expect(heard).toHaveBeenCalledTimes(2);
        expect(log.entries.map((one) => [one.sender, one.status])).toEqual([
            [UNKNOWN_SENDER, 'ok'],
            ['street', 'ok']
        ]);
    });

    it('marks an event nobody heard', () => {
        const log = new MessageLog();
        new EventBus<Events>({ log }).as('street').emit('street.lit', 1);

        expect(log.entries[0]?.status).toBe('nobody');
    });

    it('logs a command by its sender, handled or refused, and one with no handler', () => {
        const log = new MessageLog();
        const bus = new CommandBus<Commands>({ log });
        bus.as('shell').dispatch('watcher.alert', { why: 'none yet' });
        bus.handle('watcher.alert', ({ why }) => why !== 'no');
        bus.as('shell').dispatch('watcher.alert', { why: 'ok' });
        bus.as('story').dispatch('watcher.alert', { why: 'no' });

        expect(log.entries.map((one) => [one.sender, one.status])).toEqual([
            ['story', 'refused'],
            ['shell', 'ok'],
            ['shell', 'nobody']
        ]);
    });

    it('lets a sender ask, handle and be heard like the bus itself', () => {
        const bus = new CommandBus<Commands, { 'watcher.alert': number }>();
        bus.as('watcher').handle('watcher.alert', ({ why }) => why.length);

        expect(bus.as('shell').ask('watcher.alert', { why: 'four' })).toBe(4);
    });

    it('lets a sender listen to events through the bus', () => {
        const bus = new EventBus<Events>();
        const heard = vi.fn();
        bus.as('shell').on('street.lit', heard);
        bus.emit('street.lit', 9);

        expect(heard).toHaveBeenCalledWith(9);
    });
});

describe('what a part is handed', () => {
    it('is a view of a bus that names its sender, never the bare bus (the compiler refuses that)', () => {
        const events = new EventBus<Events>();
        const commands = new CommandBus<Commands>();
        // @ts-expect-error a bare bus has no sender, so a part may not be given one
        const bare: EventChannel<Events> = events;
        // @ts-expect-error nor a bare command bus
        const bareCommands: CommandChannel<Commands> = commands;
        const named: EventChannel<Events> = events.as('street');
        const namedCommands: CommandChannel<Commands> = commands.as('street');
        expect([named.sender, namedCommands.sender, bare, bareCommands].slice(0, 2)).toEqual(['street', 'street']);
    });
});

describe('traces', () => {
    type Chain = { 'street.lit': number; 'shell.ran': number; 'hub.moved': number };
    type Orders = { 'watcher.alert': { why: string } };

    it('gives every message its own id, and a root is its own trace', () => {
        const log = new MessageLog();
        const bus = new EventBus<Chain>({ log });
        bus.emit('street.lit', 1);
        bus.emit('street.lit', 2);

        const [second, first] = log.entries;
        expect(first!.id).not.toBe(second!.id);
        expect([first!.trace, first!.parent, first!.depth]).toEqual([first!.id, undefined, 0]);
        expect(second!.trace).toBe(second!.id);
    });

    it('makes what a listener sends a child of the message it heard, in the same trace', () => {
        const log = new MessageLog();
        const bus = new EventBus<Chain>({ log });
        bus.on('street.lit', (n) => bus.as('shell').emit('shell.ran', n));
        bus.on('shell.ran', (n) => bus.as('hub').emit('hub.moved', n));
        bus.emit('street.lit', 1);

        const byName = Object.fromEntries(log.entries.map((one) => [one.name, one]));
        const root = byName['street.lit']!;
        expect(byName['shell.ran']).toMatchObject({ parent: root.id, trace: root.id, depth: 1 });
        expect(byName['hub.moved']).toMatchObject({ parent: byName['shell.ran']!.id, trace: root.id, depth: 2 });
    });

    it('follows a chain through a command and back into an event, over two buses', () => {
        const log = new MessageLog();
        const events = new EventBus<Chain>({ log });
        const orders = new CommandBus<Orders>({ log });
        events.on('street.lit', () => orders.as('shell').dispatch('watcher.alert', { why: 'lit' }));
        orders.handle('watcher.alert', () => events.as('watcher').emit('hub.moved', 1));
        events.emit('street.lit', 1);

        const [moved, alert, lit] = log.entries;
        expect([lit!.depth, alert!.depth, moved!.depth]).toEqual([0, 1, 2]);
        expect([alert!.parent, moved!.parent]).toEqual([lit!.id, alert!.id]);
        expect(new Set(log.entries.map((one) => one.trace))).toEqual(new Set([lit!.id]));
    });

    it('starts a new trace for what is sent after the first has finished', () => {
        const log = new MessageLog();
        const bus = new EventBus<Chain>({ log });
        bus.on('street.lit', () => bus.emit('shell.ran', 1));
        bus.emit('street.lit', 1);
        bus.emit('street.lit', 2);

        const traces = new Set(log.entries.map((one) => one.trace));
        expect(traces.size).toBe(2);
        expect(log.entries.filter((one) => one.parent === undefined)).toHaveLength(2);
    });

    it('says how each ended, and how long it took', () => {
        const log = new MessageLog();
        const bus = new EventBus<Chain>({ log });
        const orders = new CommandBus<Orders>({ log });
        bus.on('shell.ran', () => {
            throw new Error('x');
        });
        orders.handle('watcher.alert', () => false);
        bus.emit('street.lit', 1);
        bus.emit('shell.ran', 1);
        orders.dispatch('watcher.alert', { why: 'a' });

        expect(log.entries.map((one) => one.status)).toEqual(['refused', 'failed', 'nobody']);
        expect(log.entries.every((one) => one.took !== undefined && one.took >= 0)).toBe(true);
    });

    it('is open while a message is being delivered, and ends a command whose handler throws as failed', () => {
        const log = new MessageLog();
        const bus = new EventBus<Chain>({ log });
        const orders = new CommandBus<Orders>({ log });
        let during: string | undefined;
        bus.on('street.lit', () => (during = log.entries[0]?.status));
        orders.handle('watcher.alert', () => {
            throw new Error('x');
        });
        bus.emit('street.lit', 1);
        expect(() => orders.dispatch('watcher.alert', { why: 'a' })).toThrow();

        expect(during).toBe('open');
        expect(log.entries[0]?.status).toBe('failed');
    });
});
