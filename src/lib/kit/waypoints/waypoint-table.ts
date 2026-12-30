/**
 * A place's waypoints as a table, so they can be moved by editing numbers: where each one is,
 * what the eyes rest on there, the words it answers to, and the ways between them (the points
 * the feet pass through). `layout` makes the mesh the travellers walk from it. Pure.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { walkThrough, type LegKind, type Speeds } from './waypoint-legs';
import { NavMesh } from './nav-mesh';
import type { Ground } from './nav-agent';

export type Waypoint = {
    /** Where the feet stand. */
    at: Vec3Tuple;
    /** What the eyes rest on while standing there. */
    look: Vec3Tuple;
    /** What it is called, and the other names it answers to, for typing. */
    names?: readonly string[];
};

/** A way between two waypoints, walkable either way, through the points between them (`via`). */
export type Route = {
    from: string;
    to: string;
    via?: readonly Vec3Tuple[];
    kind?: LegKind;
};

export type Table<Id extends string = string> = {
    waypoints: Readonly<Record<Id, Waypoint>>;
    ways: readonly Route[];
};

/** The mesh and lookups of a table. A way to a waypoint that is not in it throws: it is a typo. */
export class Layout<Id extends string = string> {
    readonly ids: readonly Id[];
    readonly navMesh: NavMesh;
    private readonly known: ReadonlySet<string>;

    constructor(private readonly props: LayoutProps<Id>) {
        const { table } = props;
        this.ids = Object.keys(table.waypoints) as Id[];
        this.known = new Set<string>(this.ids);
        this.navMesh = new NavMesh({
            links: table.ways.map((way) => {
                for (const end of [way.from, way.to]) if (!this.known.has(end)) throw new Error(`a way runs to '${end}', which is not a waypoint`);
                const points = [this.waypoint(way.from).at, ...(way.via ?? []), this.waypoint(way.to).at];
                return { from: way.from, to: way.to, legs: [walkThrough(points, way.kind)] };
            })
        });
    }

    waypoint = (id: string) => this.props.table.waypoints[id as Id];

    has = (id: string): id is Id => this.known.has(id);

    /** The waypoint a word names (its id, or one of its names), if one. */
    find = (word: string): Id | undefined => {
        const said = (text: string) => text.trim().toLowerCase();
        return this.ids.find((id) => id === word) ?? this.ids.find((id) => this.waypoint(id).names?.some((n) => said(n) === said(word)));
    };
}

export type LayoutProps<Id extends string = string> = { table: Table<Id> };

/** What a traveller needs to walk a layout: its name, where it starts and how fast it goes. */
export const groundOf = (around: Layout, { id, start, speeds, called }: { id: string; start: string; speeds: Speeds; called?: Ground['called'] }): Ground => ({
    id,
    navMesh: around.navMesh,
    waypoint: around.waypoint,
    find: around.find,
    called,
    start,
    speeds
});
