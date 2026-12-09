import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '$lib/core/messaging/bus';
import { CommandBus } from '$lib/core/messaging/command-bus';
import { KEPT, WristDeck } from './deck';
import { serveWrist } from './serve';

const line = (serial: number) => ({ serial, who: 'butler', name: 'WINSLOW', text: `${serial}` });
const lines = (deck: WristDeck) => {
	let kept: readonly { text: string }[] = [];
	deck.subscribe((now) => (kept = now.lines))();
	return kept.map((l) => l.text);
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

	it('keeps the last of the channel, each message once, until a new visit', () => {
		const deck = new WristDeck();
		for (let i = 0; i < KEPT + 2; i++) deck.hear(line(i));
		deck.hear(line(KEPT + 1));
		expect(lines(deck)).toHaveLength(KEPT);
		expect(lines(deck)[0]).toBe('2');
		deck.look();
		deck.reset();
		expect(lines(deck)).toEqual([]);
		expect(deck.raised).toBe(false);
	});

	it('says when it is up or down, and comes down for a trip or an intercept', () => {
		const events = new EventBus();
		const commands = new CommandBus();
		const deck = new WristDeck();
		const heard = vi.fn();
		events.on('wrist.changed' as never, heard);
		const release = serveWrist(commands as never, events as never, deck);
		commands.dispatch('wrist.look' as never, {} as never);
		commands.dispatch('wrist.look' as never, { page: 'menu' } as never);
		expect(heard.mock.calls).toEqual([[{ raised: true }]]);
		events.emit('world.travelling' as never, {} as never);
		expect(deck.raised).toBe(false);
		deck.look();
		events.emit('watcher.acted' as never, { what: 'intercept' } as never);
		expect(deck.raised).toBe(false);
		release();
		deck.look();
		expect(heard).toHaveBeenCalledTimes(4);
	});
});
