/**
 * The visit in the order it is played, as the top of the map: hack → train → street → arcade →
 * chase → … Each stage holds the beats, places and lessons of that stretch. Built from the
 * destinations (`destinations.ts`), so a new beat falls into the stage it follows.
 */
import { BEATS } from '#lib/visit/story';
import { ALL, LINKS, PARTS, keys, type Destination } from './destinations';
import type { MapEdge, MapGraph, MapNode } from './graph';

/** Where each stage of the opening begins: a beat belongs to the stage that last began before it. */
const OPENING: readonly [string, string][] = [
    ['Train', 'ride'],
    ['Street', 'roam'],
    ['Arcade', 'arcade'],
    ['Leaving', 'leave'],
    ['The turn', 'stir'],
    ['Chase', 'chase1'],
    ['The fall', 'cliff'],
    ['Safehouse', 'safe'],
    ['The run', 'flee1']
];

const slug = (title: string) =>
    title
        .toLowerCase()
        .replace(/[^a-z]+/g, '-')
        .replace(/^-|-$/g, '');

type Stage = { title: string; nodes: Destination[]; free?: boolean };

const stages = (): Stage[] => {
    const byId = new Map(ALL.map((d) => [d.id, d]));
    const part = (title: string) => PARTS.find((p) => p.title === title)?.nodes ?? [];
    const hack = part('Break-in');
    const out: Stage[] = [
        { title: 'Hack', nodes: hack.slice(0, -1) },
        { title: 'Scan', nodes: hack.slice(-1) }
    ];
    let current: Stage | undefined;
    for (const { id } of BEATS) {
        const begins = OPENING.find(([, first]) => first === id);
        if (begins) out.push((current = { title: begins[0], nodes: [] }));
        current!.nodes.push(byId.get(keys.beat(id))!);
    }
    out.push(
        { title: 'City journey', nodes: part('City journey') },
        { title: 'City places', nodes: part('City waypoints'), free: true },
        { title: 'Doors', nodes: part('Sections'), free: true }
    );
    const end = part('Endgame');
    out.push({ title: 'Blackout', nodes: end.filter((d) => d.to.at === 'blackout') }, { title: 'Arrival', nodes: end.filter((d) => d.to.at === 'cinematic') });
    return out;
};

/** The visit as a tree of stages, each holding its places in order, with an arrow for each step on. */
export const journeyGraph = (): MapGraph => {
    const nodes: MapNode[] = [];
    const edges: MapEdge[] = [];
    const all = stages().filter((stage) => stage.nodes.length);
    let before: { id: string; last: string } | undefined;
    for (const stage of all) {
        const id = `journey:${slug(stage.title)}`;
        nodes.push({ id, label: stage.title, parent: undefined, destination: stage.nodes[0] });
        stage.nodes.forEach((node, i) => {
            nodes.push({
                id: node.id,
                label: node.label,
                parent: id,
                destination: node,
                free: stage.free
            });
            if (!stage.free && i) edges.push({ from: stage.nodes[i - 1].id, to: node.id });
            // what lies inside a place: its spots and lessons, one after the other
            for (const inner of node.within ?? [])
                nodes.push({
                    id: inner.id,
                    label: inner.label,
                    parent: node.id,
                    destination: inner,
                    free: true
                });
        });
        if (before) {
            const how = LINKS.find((l) => l.from === before!.last && l.to === stage.nodes[0].id)?.how;
            edges.push({ from: before.id, to: id, how });
            // and the last place of one stage leads to the first of the next
            edges.push({ from: before.last, to: stage.nodes[0].id, how });
        }
        before = { id, last: stage.nodes.at(-1)!.id };
    }
    return { nodes, edges };
};
