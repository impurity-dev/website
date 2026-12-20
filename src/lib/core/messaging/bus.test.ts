import { describe, expect, it, vi } from 'vitest';
import { EventBus } from './bus';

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
