import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '#lib/core/messaging/bus';
import { CommandBus } from '#lib/core/messaging/command-bus';
import { KEPT, WristDeck, type FeedEntry } from './deck';
import { serveWrist } from './serve';

const line = (serial: number) => ({
    serial,
    who: 'butler',
    name: 'WINSLOW',
    text: `${serial}`,
    tone: '#4af2a1'
});
const feed = (deck: WristDeck) => {
    let kept: readonly FeedEntry[] = [];
    deck.subscribe((now) => (kept = now.feed))();
    return kept;
};

describe('the wrist deck', () => {
    it('is brought up to a page, turned between pages, and let down', () => {
        const deck = new WristDeck();
        expect(deck.state).toBe('lowered');
        deck.look();
        expect(deck.state).toBe('talk');
        deck.look('menu');
        expect(deck.state).toBe('menu');
        deck.away();
        expect(deck.raised).toBe(false);
    });

    it('keeps what the terminal prints and what is said, in order, each said once', () => {
        const deck = new WristDeck();
        deck.echo('input', 'ls');
        deck.echo('out', 'arcade  cafe');
        deck.hear(line(1));
        deck.hear(line(1));
        deck.echo('error', 'cd: nowhere: No such file or directory');
        expect(feed(deck).map((e) => e.kind)).toEqual(['input', 'out', 'chat', 'error']);
        const said = feed(deck)[2];
        expect(said.kind === 'chat' && said.tone).toBe('#4af2a1');
        // heard while down, it stays down: it comes up only when asked
        expect(deck.raised).toBe(false);
    });

    it('keeps only the last of it, until a new visit', () => {
        const deck = new WristDeck();
        for (let i = 0; i < KEPT + 5; i++) deck.echo('out', `${i}`);
        expect(feed(deck)).toHaveLength(KEPT);
        expect(feed(deck)[0].text).toBe('5');
        deck.look();
        deck.reset();
        expect(feed(deck)).toEqual([]);
        expect(deck.raised).toBe(false);
    });

    it('hears the terminal, says when it is up or down, and comes down for a trip or an intercept', () => {
        const events = new EventBus();
        const commands = new CommandBus();
        const deck = new WristDeck();
        const heard = vi.fn();
        events.on('wrist.changed' as never, heard);
        const release = serveWrist(commands as never, events as never, deck);
        events.emit('terminal.printed' as never, { kind: 'out', text: 'hello' } as never);
        expect(feed(deck).at(-1)).toEqual({ kind: 'out', text: 'hello' });
        commands.dispatch('wrist.look' as never, {} as never);
        commands.dispatch('wrist.look' as never, { page: 'menu' } as never);
        expect(heard.mock.calls).toEqual([[{ raised: true, page: 'talk' }], [{ raised: true, page: 'menu' }]]);
        events.emit('world.travelling' as never, {} as never);
        expect(deck.raised).toBe(false);
        deck.look();
        events.emit('watcher.acted' as never, { what: 'intercept' } as never);
        expect(deck.raised).toBe(false);
        release();
        deck.look();
        events.emit('terminal.printed' as never, { kind: 'out', text: 'gone' } as never);
        expect(feed(deck).at(-1)?.text).toBe('hello');
        expect(heard).toHaveBeenCalledTimes(5);
    });
});
