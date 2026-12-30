import { describe, expect, it } from 'vitest';
import { EventBus } from '#lib/core/messaging/bus';
import { CommandBus } from '#lib/core/messaging/command-bus';
import { MessageLog } from '#lib/core/messaging/message-log';
import { Lifecycle } from './lifecycle';

class Probe extends Lifecycle {
    readonly log: string[] = [];
    make = (name: string) => this.own({ dispose: () => this.log.push(name) });
    release = (name: string) => this.ownSubscriber(() => this.log.push(name));
}

describe('Lifecycle', () => {
    it('releases in the order registered', () => {
        const p = new Probe();
        p.make('a');
        p.release('b');
        p.make('c');
        p.dispose();
        expect(p.log).toEqual(['a', 'b', 'c']);
    });
    it('registers a part twice only once', () => {
        const p = new Probe();
        const part = p.make('a');
        const again = (p as unknown as { own: (x: typeof part) => typeof part }).own(part);
        p.dispose();
        expect(again).toBe(part);
        expect(p.log).toEqual(['a']);
    });
    it('disposes once', () => {
        const p = new Probe();
        p.make('a');
        p.dispose();
        p.dispose();
        expect(p.log).toEqual(['a']);
    });
});

describe('Lifecycle buses', () => {
    type Events = { arrived: { at: number } };
    type Commands = { walk: { to: number } };
    type WalkerProps = { events: EventBus<Events>; commands: CommandBus<Commands> };

    class Walker extends Lifecycle {
        seen: number[] = [];
        constructor(props: WalkerProps) {
            super();
            this.listen(props.events, 'arrived', (p) => this.seen.push(p.at));
            this.handle(props.commands, 'walk', (p) => p.to > 0);
        }
    }
    it('a listener fires, and dispose unsubscribes', () => {
        const events = new EventBus<Events>();
        const w = new Walker({ events, commands: new CommandBus<Commands>() });
        events.emit('arrived', { at: 3 });
        w.dispose();
        events.emit('arrived', { at: 4 });
        expect(w.seen).toEqual([3]);
    });
    it('a command is handled once, and let go on dispose', () => {
        const commands = new CommandBus<Commands>();
        const w = new Walker({ events: new EventBus<Events>(), commands });
        expect(commands.dispatch('walk', { to: 1 })).toBe(true);
        expect(() => new Walker({ events: new EventBus<Events>(), commands })).toThrow(/already has a handler/);
        w.dispose();
        expect(commands.dispatch('walk', { to: 1 })).toBe(false);
    });
    it('tells the log which class hears an event and which takes a command', () => {
        const log = new MessageLog();
        const events = new EventBus<Events>({ log });
        const commands = new CommandBus<Commands>({ log });
        new Walker({ events, commands });
        events.emit('arrived', { at: 1 });
        commands.dispatch('walk', { to: 1 });
        expect(log.entries.map((one) => one.heardBy)).toEqual([['Walker'], ['Walker']]);
    });
});
