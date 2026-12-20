/**
 * The state map's data: every state of the machines the app runs, as a tree of nodes (a state
 * that holds a machine is a container of that machine's states) with an arrow per allowed move.
 * Built from `StateMachine.graph()` and where each machine is mounted, not listed by hand; the jump
 * destinations are merged in by key (`destinations.ts`).
 */
import { Registry } from '#lib/core/lifecycle/registry';
import type { Destination, Link } from './destinations';

/** A machine and the state that holds it (`''`: a root). Only what the map reads of it. */
export type Mount = {
    under: string;
    machine: {
        readonly id: string;
        graph(): Record<string, readonly string[]>;
        readonly state?: string;
        readonly running?: boolean;
    };
    /** A fresh machine drawn for its moves alone: the running ones with this id are the real ones. */
    standIn?: boolean;
};

export type MapNode = {
    /** The state's path: `app:world:stages:opening`. */
    id: string;
    label: string;
    parent: string | undefined;
    /** Present when a click goes there. */
    destination?: Destination;
    /** The states beside it can all be reached from it: no arrows are drawn between them. */
    free?: boolean;
};

export type MapEdge = { from: string; to: string; how?: string };

export type MapGraph = { nodes: MapNode[]; edges: MapEdge[] };

const join = (...words: string[]) => words.filter(Boolean).join(':');

/** The path with its last machine and state taken off. */
const parentOf = (id: string): string | undefined => {
    const words = id.split(':');
    return words.length > 2 ? words.slice(0, -2).join(':') : undefined;
};

export const buildGraph = (mounts: readonly Mount[], destinations: readonly Destination[], links: readonly Link[]): MapGraph => {
    const nodes = new Registry<MapNode>({ what: 'node' });
    const edges: MapEdge[] = [];
    const add = (node: MapNode) => {
        const known = nodes.find(node.id);
        if (known) Object.assign(known, { destination: node.destination ?? known.destination });
        else nodes.add(node.id, node);
        return nodes.get(node.id);
    };

    for (const { under, machine } of mounts) {
        const graph = machine.graph();
        const states = Object.keys(graph);
        // every state reaches every other: a row of places, not a flow
        const free = states.length > 3 && states.every((s) => states.every((o) => o === s || graph[s].includes(o)));
        for (const state of states)
            add({
                id: join(under, machine.id, state),
                label: state,
                parent: under || undefined,
                free
            });
        if (!free)
            for (const [from, tos] of Object.entries(graph))
                for (const to of tos)
                    if (to !== from)
                        edges.push({
                            from: join(under, machine.id, from),
                            to: join(under, machine.id, to)
                        });
    }

    for (const destination of destinations) {
        const parent = parentOf(destination.id);
        add({ id: destination.id, label: destination.label, parent, destination });
    }
    for (const { from, to, how } of links) edges.push({ from, to, how });
    return { nodes: [...nodes.values()], edges };
};

/** The ids of all that are inside `id`, at any depth. */
export const within = (graph: MapGraph, id: string): string[] => {
    const inside: string[] = [];
    const stack = [id];
    while (stack.length) {
        const at = stack.pop()!;
        for (const node of graph.nodes)
            if (node.parent === at) {
                inside.push(node.id);
                stack.push(node.id);
            }
    }
    return inside;
};

/** Who holds `id`, outermost first. */
export const holders = (graph: MapGraph, id: string): string[] => {
    const byId = new Map(graph.nodes.map((n) => [n.id, n]));
    const out: string[] = [];
    for (let at = byId.get(id)?.parent; at; at = byId.get(at)?.parent) out.unshift(at);
    return out;
};
