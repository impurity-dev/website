import type { Announces, Handles, Listens } from '#lib/core/messaging/channels';
import type { WorldEvents } from '#lib/engine/messages';
import type { WatcherEvents } from '#lib/kit/watcher';
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import type { WristDeck } from './deck';
import type { WristCommands, WristEvents } from './messages';

/**
 * Takes on what may be asked of the wrist deck, keeps what the terminal prints on its feed, and
 * lets it down when something comes at you.
 */
type WristServerProps = {
    commands: Handles<WristCommands>;
    events: Listens<WorldEvents & WatcherEvents & WristEvents> & Announces<WristEvents>;
    deck: WristDeck;
};

class WristServer extends Lifecycle {
    constructor(props: WristServerProps) {
        super();
        const { commands, events, deck } = props;
        let [raised, state] = [deck.raised, deck.state];
        this.ownSubscriber(
            deck.subscribe(() => {
                if (deck.raised === raised && deck.state === state) return;
                [raised, state] = [deck.raised, deck.state];
                events.emit('wrist.changed', { raised, page: deck.state === 'lowered' ? undefined : deck.state });
            })
        );
        this.ownSubscriber(commands.handle('wrist.look', ({ page }) => deck.look(page)));
        this.ownSubscriber(commands.handle('wrist.away', () => deck.away()));
        this.listen(events, 'terminal.printed', ({ kind, text }) => deck.echo(kind, text));
        this.listen(events, 'world.travelling', () => deck.away());
        this.listen(events, 'watcher.acted', ({ what }) => {
            if (what === 'intercept') deck.away();
        });
    }
}

export const serveWrist = (commands: Handles<WristCommands>, events: Listens<WorldEvents & WatcherEvents & WristEvents> & Announces<WristEvents>, deck: WristDeck) =>
    new WristServer({ commands, events, deck }).dispose;
