/**
 * A place's waypoints as a table, so they can be moved by editing numbers: where each one is,
 * what the eyes rest on there, the words it answers to, and the ways between them (the points
 * the feet pass through). `layout` makes the mesh the travellers walk from it. Pure.
 */
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { walkThrough, type LegKind, type Speeds } from './legs';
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

export type Layout<Id extends string = string> = {
    ids: readonly Id[];
    navMesh: NavMesh;
    waypoint: (id: string) => Waypoint;
    has: (id: string) => id is Id;
    /** The waypoint a word names (its id, or one of its names), if one. */
    find: (word: string) => Id | undefined;
};

/** The mesh and lookups of a table. A way to a waypoint that is not in it throws: it is a typo. */
export const layout = <Id extends string>(table: Table<Id>): Layout<Id> => {
    const ids = Object.keys(table.waypoints) as Id[];
    const known = new Set<string>(ids);
    const waypoint = (id: string) => table.waypoints[id as Id];
    // eslint-disable-next-line no-restricted-syntax -- a create/serve function or static create makes the instance it returns
    const navMesh = new NavMesh({
        links: table.ways.map((way) => {
            for (const end of [way.from, way.to]) if (!known.has(end)) throw new Error(`a way runs to '${end}', which is not a waypoint`);
            const points = [waypoint(way.from).at, ...(way.via ?? []), waypoint(way.to).at];
            return { from: way.from, to: way.to, legs: [walkThrough(points, way.kind)] };
        })
    });
    const said = (text: string) => text.trim().toLowerCase();
    return {
        ids,
        navMesh,
        waypoint,
        has: (id): id is Id => known.has(id),
        find: (word) => ids.find((id) => id === word) ?? ids.find((id) => waypoint(id).names?.some((n) => said(n) === said(word)))
    };
};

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
