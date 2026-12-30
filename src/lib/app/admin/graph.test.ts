import { gameParts } from '#lib/_test/game-parts';
import { inventoryRepository, watcherRepository } from '#lib/_test/repositories';
import { describe, expect, it, vi } from 'vitest';
import { Blackout } from '#lib/visit/blackout/blackout-game';
import { Inventory } from '#lib/kit/rewards/inventory';
import { Story } from '#lib/visit/story/story';
import { Watcher } from '#lib/kit/watcher/watcher';
import { parsePath } from '#lib/core/machine/state-machine';
import { Game } from '#lib/app/game/game';
import { ALL, LINKS } from './destinations';
import { buildGraph, holders, within } from './graph';
import { tree } from './tree';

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
    const mounts = game.machines();
    return { mounts, graph: buildGraph(mounts, ALL, LINKS) };
};

describe('the state map graph', () => {
    const { mounts, graph } = world();
    const ids = new Set(graph.nodes.map((n) => n.id));

    it('holds every state of every machine, once', () => {
        let states = 0;
        for (const { under, machine } of mounts)
            for (const state of Object.keys(machine.graph())) {
                states++;
                expect(ids, `${under}/${machine.id}:${state}`).toContain(`${under ? `${under}:` : ''}${machine.id}:${state}`);
            }
        expect(graph.nodes.length).toBeGreaterThanOrEqual(states);
        expect(ids.size).toBe(graph.nodes.length);
    });

    it('has the puzzles, in each lesson and in the city chapter', () => {
        expect(ids).toContain('app:world:stages:opening:story:arcade:lessons:aisle:puzzle:solved');
        expect(ids).toContain('app:world:stages:explore:hub:chapter:chapter:investigating:puzzle:solved');
    });

    it('has the street’s first walk, its two long alleys among the spots, in the street’s beat', () => {
        const roam = 'app:world:stages:opening:story:roam';
        for (const node of ['firstStop', 'firstKnock', 'firstEyes', 'secondStop', 'secondDown', 'secondFlash', 'secondDecoy', 'secondGone'])
            expect(ids).toContain(`${roam}:walk:${node}`);
        for (const spot of ['lane1', 'lane2']) expect(ids).toContain(`${roam}:street:${spot}`);
        expect(graph.edges).toContainEqual({ from: `${roam}:walk:firstStop`, to: `${roam}:walk:firstKnock` });
    });

    it('gives no state a name with a colon', () => {
        for (const { machine } of mounts) for (const state of Object.keys(machine.graph())) expect(state).not.toContain(':');
    });

    it('holds every destination, each as a node that jumps', () => {
        for (const d of ALL) expect(graph.nodes.find((n) => n.id === d.id)?.destination).toBe(d);
    });

    it('has an arrow for each allowed move, between nodes that exist', () => {
        for (const { from, to } of graph.edges) {
            expect(ids, from).toContain(from);
            expect(ids, to).toContain(to);
        }
        const moves = mounts.reduce((n, { machine }) => n + Object.entries(machine.graph()).reduce((m, [s, tos]) => m + tos.filter((t) => t !== s).length, 0), 0);
        // machines where every state reaches every other draw no arrows: a row of places
        expect(graph.edges.length).toBeLessThanOrEqual(moves + LINKS.length);
        expect(graph.edges.length).toBeGreaterThan(LINKS.length);
    });

    it('reads every node as a state path, and hangs each node from a node that exists', () => {
        for (const node of graph.nodes) {
            // every id reads as machine:state pairs
            expect(() => parsePath(node.id), node.id).not.toThrow();
            if (node.parent) expect(ids, node.id).toContain(node.parent);
        }
        expect(holders(graph, 'app:world:stages:opening:story:arcade')).toEqual(['app:world', 'app:world:stages:opening']);
        expect(within(graph, 'app:world:stages:opening:story:arcade').length).toBeGreaterThan(5);
    });
});

describe('the state map tree', () => {
    const { graph } = world();
    const top = graph.nodes.filter((n) => !n.parent).map((n) => n.id);
    const overlap = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

    it('shows only the top states while everything is closed, each with a count of what it holds', () => {
        const { rows } = tree(graph, new Set());
        expect([...rows.names()].sort()).toEqual([...top].sort());
        expect(rows.get('app:world')!.kids).toBeGreaterThan(40);
        expect(rows.get('app:world')!.open).toBe(false);
    });

    it('branches an open state out to the right of it, in order, one row each', () => {
        const open = new Set(['app:world', 'app:world:stages']);
        const { rows, branches } = tree(graph, open);
        const world = rows.get('app:world')!;
        const stages = branches.find((b) => b.from === 'app:world')!.to;
        expect(stages.map((id) => id.split(':').at(-1))).toEqual(expect.arrayContaining(['waiting', 'opening', 'explore']));
        let last = -1;
        for (const id of stages) {
            const row = rows.get(id)!;
            expect(row.x).toBeGreaterThan(world.x + world.w);
            expect(row.y).toBeGreaterThan(last);
            last = row.y;
        }
    });

    it('never overlaps two rows, with everything open', () => {
        const everything = new Set(graph.nodes.filter((n) => graph.nodes.some((m) => m.parent === n.id)).map((n) => n.id));
        const { rows } = tree(graph, everything);
        const boxes = [...rows.entries()];
        expect(boxes.length).toBe(graph.nodes.length);
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(overlap(boxes[i][1], boxes[j][1]), `${boxes[i][0]} ${boxes[j][0]}`).toBe(false);
    });

    it('captions each machine where several stand at one level', () => {
        const { captions } = tree(graph, new Set());
        expect(captions.map((c) => c.text)).toEqual(expect.arrayContaining(['app', 'atmosphere', 'watcher']));
    });

    it('lets an arrow into a closed state end at it, and at the state itself once opened', () => {
        const tiny = {
            nodes: [
                { id: 'm:a', label: 'a', parent: undefined },
                { id: 'm:b', label: 'b', parent: undefined },
                { id: 'm:b:n:x', label: 'x', parent: 'm:b' }
            ],
            edges: [{ from: 'm:a', to: 'm:b:n:x' }]
        };
        expect(tree(tiny, new Set()).arrows).toEqual([{ from: 'm:a', to: 'm:b', how: undefined }]);
        expect(tree(tiny, new Set(['m:b'])).arrows[0].to).toBe('m:b:n:x');
    });
});
