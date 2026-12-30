import { describe, expect, it } from 'vitest';
import { CommandBus } from '#lib/core/messaging/command-bus';
import { EventBus } from '#lib/core/messaging/bus';
import type { WorldEvents } from '#lib/engine/messages';
import type { WatcherEvents } from '#lib/kit/watcher';
import { WristDeck } from './deck';
import type { WristCommands, WristEvents } from './messages';
import { serveWrist } from './serve';

const setup = () => {
    const commands = new CommandBus<WristCommands>();
    const events = new EventBus<WorldEvents & WatcherEvents & WristEvents>();
    const deck = new WristDeck();
    const changed: string[] = [];
    events.on('wrist.changed', ({ page }) => changed.push(page ?? 'down'));
    const stop = serveWrist(commands, events.as('test'), deck);
    return { commands, events, deck, changed, stop };
};

describe('serveWrist', () => {
    it('raises, turns and lowers the deck on command, announcing each change once, and which page it is on', () => {
        const { commands, deck, changed } = setup();
        commands.dispatch('wrist.look', { page: 'menu' });
        commands.dispatch('wrist.look', { page: 'talk' });
        commands.dispatch('wrist.away', {});

        expect(deck.raised).toBe(false);
        expect(changed).toEqual(['menu', 'talk', 'down']);
    });

    it('keeps what the terminal printed on the feed', () => {
        const { events, deck } = setup();
        events.emit('terminal.printed', { kind: 'print', text: 'hello' } as never);
        let feed: readonly unknown[] = [];
        deck.subscribe((s) => (feed = s.feed))();

        expect(feed).toHaveLength(1);
    });

    it('lets the deck down when a trip begins or something intercepts you, but not for other doings', () => {
        const { events, deck } = setup();
        deck.look();
        events.emit('watcher.acted', { what: 'stirring' });
        expect(deck.raised).toBe(true);
        events.emit('watcher.acted', { what: 'intercept' });
        expect(deck.raised).toBe(false);
        deck.look();
        events.emit('world.travelling', { to: 'x', duration: 1 });

        expect(deck.raised).toBe(false);
    });

    it('stops answering once let go', () => {
        const { commands, stop } = setup();
        stop();

        expect(commands.dispatch('wrist.look', {})).toBe(false);
    });
});
