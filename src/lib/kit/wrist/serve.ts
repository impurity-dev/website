import type { Announces, Handles, Listens } from '$lib/core/messaging/channels';
import type { WorldEvents } from '$lib/engine/messages';
import type { WatcherEvents } from '$lib/kit/watcher';
import { DisposableManager } from '$lib/engine/shared/disposable';
import type { WristDeck } from './deck';
import type { WristCommands, WristEvents } from './messages';

/**
 * Takes on what may be asked of the wrist deck, keeps what the terminal prints on its feed, and
 * lets it down when something comes at you.
 */
export const serveWrist = (
	commands: Handles<WristCommands>,
	events: Listens<WorldEvents & WatcherEvents & WristEvents> & Announces<WristEvents>,
	deck: WristDeck
) => {
	const disposable = new DisposableManager();
	let raised = deck.raised;
	disposable.addSubscriber(
		deck.subscribe(() => {
			if (deck.raised === raised) return;
			raised = deck.raised;
			events.emit('wrist.changed', { raised });
		})
	);
	for (const release of [
		commands.handle('wrist.look', ({ page }) => deck.look(page)),
		commands.handle('wrist.away', () => deck.away()),
		events.on('terminal.printed', ({ kind, text }) => deck.echo(kind, text)),
		events.on('world.travelling', () => deck.away()),
		events.on('watcher.acted', ({ what }) => {
			if (what === 'intercept') deck.away();
		})
	])
		disposable.addSubscriber(release);
	return () => disposable.dispose();
};
