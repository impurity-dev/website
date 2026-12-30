import { gameParts } from '#lib/_test/game-parts';
import { inventoryRepository, watcherRepository } from '#lib/_test/repositories';
import { describe, expect, it, vi } from 'vitest';
import { Blackout } from '#lib/visit/blackout/blackout-game';
import { Inventory } from '#lib/kit/rewards/inventory';
import { Story } from '#lib/visit/story/story';
import { Watcher } from '#lib/kit/watcher/watcher';
import { Expression } from '#lib/kit/face';
import { Game } from '#lib/app/game/game';
import { ALL, LINKS } from './destinations';
import { buildGraph } from './graph';
import { force, holdsLive, litPaths, readLive } from './admin-live';

vi.mock('#lib/core/runtime/logging');

const world = () => {
    const game = new Game(
        gameParts({
            story: new Story(),
            blackout: new Blackout(),
            watcher: new Watcher({ repository: watcherRepository(), dice: { next: () => 0.5 } }),
            inventory: new Inventory({ repository: inventoryRepository() })
        })
    );
    return { game, mounts: game.machines() };
};

describe('where every machine is', () => {
    it('reads the state of each running machine, as a path', () => {
        const { game, mounts } = world();
        game.choose();
        const paths = readLive(mounts).map((row) => row.path);
        expect(paths).toContain('app:boot');
        expect(paths).not.toContain('app:world:stages:opening');
        game.booted();
        game.grant('neo');
        expect(readLive(mounts).map((row) => row.path)).toContain('app:world');
    });

    it('reads a stand-in from the running machine that shares its id', () => {
        const { mounts } = world();
        expect(readLive(mounts).some((row) => row.machine === 'expression')).toBe(false);
        const face = new Expression({ initial: 'afraid' });
        face.machine.start();
        expect(readLive(mounts)).toContainEqual({
            machine: 'expression',
            state: 'afraid',
            path: 'expression:afraid'
        });
        face.machine.stop();
        expect(readLive(mounts).some((row) => row.machine === 'expression')).toBe(false);
    });

    it('says a container holds a live state', () => {
        const graph = buildGraph(world().mounts, ALL, LINKS);
        const lit = litPaths([{ machine: 'story', state: 'roam', path: 'app:world:stages:opening:story:roam' }]);
        expect(holdsLive(graph, lit, 'app:world:stages:opening')).toBe(true);
        expect(holdsLive(graph, lit, 'app:world:stages:explore')).toBe(false);
        expect(holdsLive(graph, lit, 'app:world:stages:opening:story:roam')).toBe(true);
    });
});

describe('moving a machine to the state pointed at', () => {
    it('puts a running machine there, whatever its allowed moves say', () => {
        const { game, mounts } = world();
        game.choose();
        game.booted();
        game.grant('neo');
        expect(game.stages.state).toBe('waiting');
        // waiting may not move to opening by hand-picking, but the map may
        expect(force(mounts, 'app:world:stages:cinematic')).toBe('moved');
        expect(game.stages.state).toBe('cinematic');
    });

    it('says when the machine is not running, or the state does not exist', () => {
        const { mounts } = world();
        expect(force(mounts, 'app:world:stages:cinematic')).toBe('not-running');
        expect(force(mounts, 'app:world:stages:nowhere')).toBe('unknown');
    });

    it('moves the real machines that stand in the map as fresh ones', () => {
        const { mounts } = world();
        const face = new Expression({ initial: 'calm' });
        face.machine.start();
        expect(force(mounts, 'expression:glitch')).toBe('moved');
        expect(face.machine.state).toBe('glitch');
        face.machine.stop();
    });
});
