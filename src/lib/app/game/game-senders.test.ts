import { gameParts } from '#lib/_test/game-parts';
import { inventoryRepository, watcherRepository } from '#lib/_test/repositories';
import { describe, expect, it, vi } from 'vitest';
import { UNKNOWN_SENDER } from '#lib/core/messaging/message-log';
import { Blackout } from '#lib/visit/blackout/blackout-game';
import { Inventory } from '#lib/kit/rewards/inventory';
import { Story } from '#lib/visit/story/story';
import { Watcher } from '#lib/kit/watcher/watcher';
import { Game } from './game';

vi.mock('#lib/core/runtime/logging');

describe('who the game says things as', () => {
    it('names the part that sent each message while the game plays', () => {
        const story = new Story();
        const game = new Game(
            gameParts({
                story,
                blackout: new Blackout(),
                watcher: new Watcher({ repository: watcherRepository(), dice: { next: () => 0.5 } }),
                inventory: new Inventory({ repository: inventoryRepository() })
            })
        );
        game.messages.commands.handle('world.travel', () => undefined);
        game.messages.commands.handle('shell.run', () => undefined);
        game.messages.log.clear();

        game.choose();
        game.booted();
        game.grant('neo');
        story.skip();

        const senders = new Set(game.messages.log.entries.map((one) => one.sender));
        expect(game.messages.log.entries.length).toBeGreaterThan(0);
        expect(senders.has(UNKNOWN_SENDER)).toBe(false);
        expect(senders.has('atmosphere')).toBe(true);
    });
});
