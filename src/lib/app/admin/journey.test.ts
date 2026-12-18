import { describe, expect, it } from 'vitest';
import { BEATS } from '#lib/visit/story';
import { ALL, keys } from './destinations';
import { holders, within } from './graph';
import { journeyGraph } from './journey';
import { tree } from './tree';

describe('the visit in order', () => {
    const graph = journeyGraph();
    const top = graph.nodes.filter((n) => !n.parent);

    it('opens on the stages as they are played: hack, scan, train, street, arcade, chase …', () => {
        const names = top.map((n) => n.label);
        for (const [a, b] of [
            ['Hack', 'Scan'],
            ['Scan', 'Train'],
            ['Train', 'Street'],
            ['Street', 'Arcade'],
            ['Arcade', 'The turn'],
            ['The turn', 'Chase'],
            ['Chase', 'The fall'],
            ['The fall', 'Safehouse'],
            ['Safehouse', 'The run'],
            ['The run', 'City journey'],
            ['Doors', 'Blackout'],
            ['Blackout', 'Arrival']
        ])
            expect(names.indexOf(a), `${a} before ${b}`).toBeLessThan(names.indexOf(b));
    });

    it('holds every destination of the visit, once, inside a stage', () => {
        const ids = graph.nodes.map((n) => n.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const d of ALL) {
            expect(ids, d.id).toContain(d.id);
            expect(holders(graph, d.id)[0], d.id).toMatch(/^journey:/);
        }
    });

    it('keeps the beats in the order of the script, each in its stage', () => {
        const order = graph.nodes.filter((n) => BEATS.some((b) => keys.beat(b.id) === n.id)).map((n) => n.id);
        expect(order).toEqual(BEATS.map((b) => keys.beat(b.id)));
    });

    it('puts the spots in the street and the arcade under their beats', () => {
        const inside = (id: string) => within(graph, id).map((x) => graph.nodes.find((n) => n.id === x)!.label);
        expect(inside(keys.beat('roam'))).toEqual(expect.arrayContaining(['mouth', 'alley', 'door']));
        expect(inside(keys.beat('arcade'))).toEqual(expect.arrayContaining(['claw', 'gokarts', expect.stringMatching(/^lesson/)]));
    });

    it('lists the stages top to bottom, and branches the beats of an open one to its right', () => {
        const closed = tree(graph, new Set());
        const ys = top.map((n) => closed.rows.get(n.id)!.y);
        expect(ys).toEqual([...ys].sort((a, b) => a - b));
        const open = tree(graph, new Set(['journey:chase']));
        const chase = open.rows.get('journey:chase')!;
        const beats = open.branches.find((b) => b.from === 'journey:chase')!.to;
        expect(beats.length).toBe(7);
        for (const id of beats) expect(open.rows.get(id)!.x).toBeGreaterThan(chase.x);
    });

    it('points a state that leaves its stage at the next stage', () => {
        const flow = tree(graph, new Set(['journey:chase']));
        const last = flow.exits.filter((e) => e.from === keys.beat('chase7'));
        expect(last.map((e) => e.to)).toEqual(['journey:the-fall']);
        // inside its own stage a move stays put: no pointer
        expect(flow.exits.some((e) => e.from === keys.beat('chase3'))).toBe(false);
        // closed, a stage is one row and the way on is the row under it
        expect(tree(graph, new Set()).exits).toEqual([]);
    });
});
