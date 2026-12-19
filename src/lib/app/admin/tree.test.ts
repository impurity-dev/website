import { describe, expect, it } from 'vitest';
import type { MapGraph } from './graph';
import { tree } from './tree';

const node = (id: string, parent?: string) => ({ id, label: id.split(':').at(-1)!, parent });
const graph: MapGraph = {
    nodes: [node('app:world', undefined), node('app:world:one', 'app:world'), node('app:world:two', 'app:world'), node('app:other', undefined)],
    edges: [
        { from: 'app:world:one', to: 'app:world:two', how: 'next' },
        { from: 'app:world:two', to: 'app:other', how: 'leave' }
    ]
};
const none = new Set<string>();
const open = new Set(['app:world']);

describe('tree', () => {
    it('shows only the top states while all are closed, a row each, one under the other', () => {
        const t = tree(graph, none);

        expect([...t.rows.names()]).toEqual(['app:world', 'app:other']);
        expect(t.rows.get('app:other').y).toBeGreaterThan(t.rows.get('app:world').y);
        expect(t.branches).toEqual([]);
    });

    it('opens a state to the states it holds, one level to the right of it', () => {
        const t = tree(graph, open);

        expect([...t.rows.names()]).toEqual(['app:world', 'app:world:one', 'app:world:two', 'app:other']);
        expect(t.rows.get('app:world:one').x).toBeGreaterThan(t.rows.get('app:world').x);
        expect(t.rows.get('app:world:one').depth).toBe(1);
        expect(t.branches).toEqual([{ from: 'app:world', to: ['app:world:one', 'app:world:two'] }]);
        expect(t.rows.get('app:world').open).toBe(true);
    });

    it('counts what a state holds, and a closed one stands for what is in it', () => {
        const t = tree(graph, none);

        expect(t.rows.get('app:world').kids).toBe(2);
        expect(t.arrows).toEqual([{ from: 'app:world', to: 'app:other', how: 'leave' }]);
    });

    it('draws each move between the states that show, once, and none within one state', () => {
        const t = tree(graph, open);

        expect(t.arrows.map((a) => `${a.from}>${a.to}`).sort()).toEqual(['app:world:one>app:world:two', 'app:world:two>app:other']);
        expect(tree({ ...graph, edges: [...graph.edges, ...graph.edges] }, open).arrows).toHaveLength(2);
    });

    it('points a move that leaves its group at where it goes, beside the state', () => {
        const t = tree(graph, open);

        expect(t.exits).toHaveLength(1);
        expect(t.exits[0]).toMatchObject({ from: 'app:world:two', to: 'app:other', how: 'leave' });
        expect(t.exits[0].x).toBeGreaterThan(t.rows.get('app:world:two').x + t.rows.get('app:world:two').w);
    });

    it('skips a move to or from a state that is not on the map', () => {
        const t = tree({ ...graph, edges: [{ from: 'ghost', to: 'app:other' }] }, none);

        expect(t.arrows).toEqual([]);
    });

    it('sizes the picture to hold every row and exit', () => {
        const t = tree(graph, open);

        for (const row of t.rows.values()) {
            expect(row.x + row.w).toBeLessThanOrEqual(t.width);
            expect(row.y + row.h).toBeLessThanOrEqual(t.height);
        }
        for (const exit of t.exits) expect(exit.x + exit.w).toBeLessThanOrEqual(t.width);
    });

    it('hangs a state whose holder is missing from the top, and is empty for an empty map', () => {
        expect([...tree({ nodes: [node('a:b', 'missing')], edges: [] }, none).rows.names()]).toEqual(['a:b']);
        expect(tree({ nodes: [], edges: [] }, none)).toMatchObject({ width: 0, height: 0, arrows: [] });
    });

    it('captions a level where more than one machine sits', () => {
        const mixed: MapGraph = { nodes: [node('app:alpha:one', undefined), node('app:beta:two', undefined)], edges: [] };
        const t = tree(mixed, none);

        expect(t.captions.map((c) => c.text)).toEqual(['alpha', 'beta']);
    });
});
