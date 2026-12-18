/**
 * Lays the state map out as a tree that grows left to right and reads top to bottom: a state is a
 * row, the states it holds branch out to its right when it is open. Pure: it reads a `MapGraph`
 * and which states are open, and returns boxes, the lines that join a state to what it holds, and
 * an arrow for each move between the states that show (a closed state stands for what is in it).
 */
import { Tally } from '#lib/core/tally';
import { Registry } from '#lib/core/registry';
import type { MapEdge, MapGraph } from './graph';

export type Box = { x: number; y: number; w: number; h: number };
export type Row = Box & { depth: number; kids: number; open: boolean };
export type Arrow = { from: string; to: string; how?: string };
/** A move that leaves the group a state is in: it points at where it goes next. */
export type Exit = { from: string; to: string; how?: string; x: number; y: number; w: number };
export type Tree = {
    /** Every state that shows. */
    rows: Registry<Row>;
    /** The caption over a machine's states, where more than one machine sits at a level. */
    captions: { text: string; x: number; y: number }[];
    /** An open state and the states it holds, in order. */
    branches: { from: string; to: string[] }[];
    arrows: Arrow[];
    /** Shown beside a state that moves out of its group, naming the group it moves to. */
    exits: Exit[];
    width: number;
    height: number;
};

/** The holder of what hangs from the top of the map. */
const TOP = '';
const ROW = 32;
const GAP_Y = 8;
const GAP_X = 30;
const CHAR = 8.2;
/** A chevron button, with how many states it holds. */
const CHEVRON = 54;
const CAPTION = 20;

const widthOf = (label: string, kids: number) => Math.ceil(label.length * CHAR + 26) + (kids ? CHEVRON : 0);

export const tree = (graph: MapGraph, open: ReadonlySet<string>): Tree => {
    const info = new Map(graph.nodes.map((n) => [n.id, n]));
    /** The ids held by each state; the top of the map is held by `TOP`. */
    const kids = new Registry<string[]>({ what: 'holder' });
    for (const node of graph.nodes) {
        // a node whose holder is missing hangs from the top
        const parent = node.parent && info.has(node.parent) ? node.parent : undefined;
        kids.ensure(parent ?? TOP, () => []).push(node.id);
    }
    const count = (id: string): number => (kids.find(id) ?? []).reduce((total, child) => total + 1 + count(child), 0);

    const rows = new Registry<Row>({ what: 'row' });
    const branches: Tree['branches'] = [];
    const captions: Tree['captions'] = [];
    const machineOf = (id: string) => id.split(':').slice(0, -1).join(':');

    // pass 1: which states show, in order, and how deep
    const order: { id: string; depth: number }[] = [];
    const visit = (ids: string[], depth: number) => {
        for (const id of ids) {
            order.push({ id, depth });
            if (open.has(id) && kids.has(id)) visit(kids.get(id), depth + 1);
        }
    };
    visit(kids.find(TOP) ?? [], 0);

    // columns: one width per depth, so the branches line up
    const column: number[] = [];
    for (const { id, depth } of order) {
        const w = widthOf(info.get(id)!.label, kids.has(id) ? 1 : 0);
        column[depth] = Math.max(column[depth] ?? 0, w);
    }
    const xOf = (depth: number) => column.slice(0, depth).reduce((x, w) => x + w + GAP_X, 0);

    // pass 2: a row each, one under the other; a caption where a new machine begins
    let y = 0;
    const captioned = new Set<string>();
    /** Whether the states under `parent` belong to more than one machine. */
    const machinesAt = (parent: string | undefined) => new Set((kids.find(parent ?? TOP) ?? []).map(machineOf)).size > 1;
    for (const { id, depth } of order) {
        const node = info.get(id)!;
        const parent = node.parent && info.has(node.parent) ? node.parent : undefined;
        const key = `${parent ?? ''}|${machineOf(id)}`;
        if (machinesAt(parent) && !captioned.has(key)) {
            captioned.add(key);
            captions.push({ text: machineOf(id).split(':').at(-1)!, x: xOf(depth), y });
            y += CAPTION;
        }
        const own = kids.find(id)?.length ?? 0;
        rows.add(id, {
            x: xOf(depth),
            y,
            w: column[depth],
            h: ROW,
            depth,
            kids: own ? count(id) : 0,
            open: open.has(id) && own > 0
        });
        y += ROW + GAP_Y;
    }
    for (const [id, row] of rows) if (row.open) branches.push({ from: id, to: kids.get(id).filter((k) => rows.has(k)) });

    // a state that is closed stands for everything inside it
    const shown = (id: string): string => {
        const chain: string[] = [];
        for (let p = info.get(id)?.parent; p && info.has(p); p = info.get(p)?.parent) chain.unshift(p);
        return chain.find((holder) => !open.has(holder)) ?? id;
    };
    const seen = new Set<string>();
    const arrows: Arrow[] = [];
    for (const edge of graph.edges as MapEdge[]) {
        if (!info.has(edge.from) || !info.has(edge.to)) continue;
        const [from, to] = [shown(edge.from), shown(edge.to)];
        if (from === to || !rows.has(from) || !rows.has(to) || seen.has(`${from}>${to}`)) continue;
        seen.add(`${from}>${to}`);
        arrows.push({ from, to, how: edge.how });
    }

    // a move out of the group it is in points at the group it goes to, beside the state itself
    const holder = (id: string) => info.get(id)?.parent;
    const exits: Exit[] = [];
    const cursor = new Tally();
    for (const a of arrows) {
        const row = rows.get(a.from);
        if (row.open || holder(a.from) === holder(a.to)) continue;
        // the group it goes to: the state that holds the target, or the target itself at the top
        const target = holder(a.to) && rows.has(holder(a.to)!) ? holder(a.to)! : a.to;
        const w = Math.ceil((info.get(target)!.label.length + 2) * CHAR + 22);
        const x = cursor.find(a.from) ?? row.x + row.w + 10;
        cursor.set(a.from, x + w + 6);
        exits.push({ from: a.from, to: target, how: a.how, x, y: row.y, w });
    }

    let width = 0;
    for (const row of rows.values()) width = Math.max(width, row.x + row.w);
    for (const exit of exits) width = Math.max(width, exit.x + exit.w);
    return { rows, captions, branches, arrows, exits, width, height: Math.max(0, y - GAP_Y) };
};
