import { describe, expect, it, vi } from 'vitest';
import { EventBus } from './bus';
import { MessageLog } from './message-log';

vi.mock('#lib/core/runtime/logging');

type TestEvents = {
    goto: { from: string; to: string };
    ping: number;
};

describe('EventBus', () => {
    it('delivers emitted payloads to every handler of that event', () => {
        const bus = new EventBus<TestEvents>();
        const a = vi.fn();
        const b = vi.fn();
        bus.on('goto', a);
        bus.on('goto', b);

        bus.emit('goto', { from: 'home', to: 'about' });

        expect(a).toHaveBeenCalledWith({ from: 'home', to: 'about' });
        expect(b).toHaveBeenCalledWith({ from: 'home', to: 'about' });
    });

    it('does not deliver to handlers of other events', () => {
        const bus = new EventBus<TestEvents>();
        const ping = vi.fn();
        bus.on('ping', ping);

        bus.emit('goto', { from: 'a', to: 'b' });

        expect(ping).not.toHaveBeenCalled();
    });

    it('is a no-op to emit an event nobody listens to', () => {
        const bus = new EventBus<TestEvents>();
        expect(() => bus.emit('ping', 1)).not.toThrow();
    });

    it('stops delivering after off()', () => {
        const bus = new EventBus<TestEvents>();
        const handler = vi.fn();
        bus.on('ping', handler);

        bus.off('ping', handler);
        bus.emit('ping', 1);

        expect(handler).not.toHaveBeenCalled();
    });

    it('returns an unsubscribe function from on()', () => {
        const bus = new EventBus<TestEvents>();
        const handler = vi.fn();
        const unsubscribe = bus.on('ping', handler);

        bus.emit('ping', 1);
        unsubscribe();
        bus.emit('ping', 2);

        expect(handler).toHaveBeenCalledTimes(1);
        expect(handler).toHaveBeenCalledWith(1);
    });

    it('registers the same handler only once', () => {
        const bus = new EventBus<TestEvents>();
        const handler = vi.fn();
        bus.on('ping', handler);
        bus.on('ping', handler);

        bus.emit('ping', 1);

        expect(handler).toHaveBeenCalledTimes(1);
    });

    it('fires once() handlers a single time', () => {
        const bus = new EventBus<TestEvents>();
        const handler = vi.fn();
        bus.once('ping', handler);

        bus.emit('ping', 1);
        bus.emit('ping', 2);

        expect(handler).toHaveBeenCalledTimes(1);
        expect(handler).toHaveBeenCalledWith(1);
    });

    it('keeps other handlers when a once() handler removes itself mid-emit', () => {
        const bus = new EventBus<TestEvents>();
        const persistent = vi.fn();
        bus.once('ping', vi.fn());
        bus.on('ping', persistent);

        bus.emit('ping', 1);
        bus.emit('ping', 2);

        expect(persistent).toHaveBeenCalledTimes(2);
    });
});

describe('EventBus delivery', () => {
    it('lets every listener hear it when one throws, and says which failed', async () => {
        const { logger } = await import('#lib/core/runtime/logging');
        const bus = new EventBus<TestEvents>();
        const after = vi.fn();
        bus.on(
            'ping',
            () => {
                throw new Error('broken');
            },
            'Hud'
        );
        bus.on('ping', after);

        expect(() => bus.emit('ping', 1)).not.toThrow();

        expect(after).toHaveBeenCalledWith(1);
        expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('Hud failed hearing ping'), expect.any(Error));
    });

    it('does not run a listener added while it is delivered, nor one removed before its turn', () => {
        const bus = new EventBus<TestEvents>();
        const late = vi.fn();
        const gone = vi.fn();
        bus.on('ping', () => {
            bus.on('ping', late);
            off();
        });
        const off = bus.on('ping', gone);
        bus.emit('ping', 1);
        expect(late).not.toHaveBeenCalled();
        expect(gone).not.toHaveBeenCalled();
        bus.emit('ping', 2);
        expect(late).toHaveBeenCalledWith(2);
    });

    it('delivers an event sent from a listener after the one being delivered, in the order sent', () => {
        const bus = new EventBus<TestEvents>();
        const order: string[] = [];
        bus.on('ping', (n) => {
            order.push(`first ${n}`);
            if (n === 1) {
                bus.emit('ping', 2);
                bus.emit('ping', 3);
                order.push('first done');
            }
        });
        bus.on('ping', (n) => order.push(`second ${n}`));

        bus.emit('ping', 1);

        expect(order).toEqual(['first 1', 'first done', 'second 1', 'first 2', 'second 2', 'first 3', 'second 3']);
    });

    it('carries on after a nested send even when a listener throws', () => {
        const bus = new EventBus<TestEvents>();
        const heard = vi.fn();
        bus.on('ping', (n) => {
            if (n === 1) throw new Error('x');
            heard(n);
        });
        bus.emit('ping', 1);
        bus.emit('ping', 2);
        expect(heard).toHaveBeenCalledWith(2);
    });

    it('logs who heard each event, as they said they were', () => {
        const log = new MessageLog();
        const bus = new EventBus<TestEvents>({ log });
        bus.on('ping', () => {}, 'Hud');
        bus.as('main').on('ping', () => {});
        bus.emit('ping', 1, 'street');
        expect(log.entries[0]).toMatchObject({ sender: 'street', status: 'ok', heardBy: ['Hud', 'main'] });
        bus.emit('goto', { from: 'a', to: 'b' });
        expect(log.entries[0]).toMatchObject({ status: 'nobody', heardBy: [] });
    });
});
