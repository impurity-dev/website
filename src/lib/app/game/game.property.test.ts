import { gameParts } from '#lib/_test/game-parts';
import { inventoryRepository, watcherRepository } from '#lib/_test/repositories';
import { describe, expect, vi } from 'vitest';
import { Blackout } from '#lib/visit/blackout/blackout-game';
import { Inventory } from '#lib/kit/rewards/inventory';
import { Story } from '#lib/visit/story/story';
import { Watcher } from '#lib/kit/watcher/watcher';
import { fc, property } from '#lib/_test/property';
import { Game } from './game';
import type { Stage } from '#lib/app/stage/stages';

vi.mock('#lib/core/runtime/logging');

const NOTHING = {} as Record<string, never>;

const build = () => {
    const parts = {
        story: new Story(),
        blackout: new Blackout(),
        watcher: new Watcher({ repository: watcherRepository(), dice: { next: () => 0.5 } }),
        inventory: new Inventory({ repository: inventoryRepository() })
    };
    const game = new Game(gameParts(parts));
    const { events, commands } = game.messages;
    commands.handle('world.travel', vi.fn());
    commands.handle('shell.run', vi.fn());
    game.choose();
    game.booted();
    game.grant('neo');
    const stage = (): Stage => game.snapshot().stage!;
    return { ...parts, game, commands, stage, ready: () => events.emit('world.ready', {}) };
};

type Build = ReturnType<typeof build>;

/** Everything a visitor or the world can ask of the stages, in any order. */
const MOVES: Record<string, (t: Build, tick: number) => void> = {
    ready: (t) => t.ready(),
    skip: (t) => void t.story.command('skip'),
    blackout: (t) => t.commands.dispatch('stage.blackout', { held: [] }),
    leave: (t) => t.commands.dispatch('stage.leave', NOTHING),
    depart: (t) => t.commands.dispatch('stage.depart', NOTHING),
    cinematic: (t) => t.commands.dispatch('stage.cinematic', NOTHING),
    endCinematic: (t) => t.commands.dispatch('stage.endCinematic', NOTHING),
    proceed: (t) => t.blackout.proceed(),
    close: (t) => t.blackout.close(),
    tick: (t, n) => t.game.tick(n),
    travel: (t) => t.watcher.travel()
};

const SEQUENCE = fc.array(
    fc.record({
        move: fc.constantFrom(...Object.keys(MOVES)),
        tick: fc.double({ min: 0, max: 1, noNaN: true })
    }),
    { maxLength: 60 }
);

describe('the stages, for any order of asking', () => {
    property('run one part at a time, matching the stage', [SEQUENCE], (moves) => {
        const t = build();
        for (const { move, tick } of moves) {
            MOVES[move](t, tick);
            const stage = t.stage();
            expect([t.story.active, t.blackout.open]).toEqual([stage === 'opening', stage === 'blackout']);
        }
    });

    // "never lock content": whatever has been asked, the way out is open
    property('always let `skip tutorial` and the way out of a fight and a cinematic reach free play', [SEQUENCE], (moves) => {
        const t = build();
        for (const { move, tick } of moves) MOVES[move](t, tick);
        t.ready();
        t.story.command('skip tutorial');
        t.blackout.close();
        t.commands.dispatch('stage.endCinematic', NOTHING);
        expect(t.stage()).toBe('explore');
    });
});
