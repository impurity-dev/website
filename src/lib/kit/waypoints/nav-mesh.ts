/**
 * A waypoint mesh: the places a visitor can stand (waypoints) and the stretches between them
 * (hops, each a list of legs on foot, by deck or by ride). Pure data and graph queries, with no
 * idea of who walks it: `traveller.ts` is the machine that moves along it, and each place (the
 * city, the street, the arcade) makes its own from a table (`table.ts`). A hop is the same
 * stretch both ways, its legs turned about.
 *
 * Extending a place is adding a waypoint and the hops to its neighbours; everything that
 * walks, gates or announces works from the mesh.
 */
import { Registry } from '#lib/core/lifecycle/registry';
import { turnedAbout, type Leg } from './waypoint-legs';

/** A stretch from one waypoint to the next, with the legs that make it. */
export type Hop = { from: string; to: string; legs: Leg[] };

/** The same stretch the other way: its legs are turned about when first asked for, as a link's legs may be dear to make. */
const turned = (link: Hop): Hop => {
    let legs: Leg[] | undefined;
    return {
        from: link.to,
        to: link.from,
        get legs() {
            return (legs ??= turnedAbout(link.legs));
        }
    };
};

export type NavMeshProps = {
    links: readonly Hop[];
};

/** A mesh made from links, each one stretch between two waypoints, walkable either way. */
export class NavMesh {
    /** Every waypoint that has a way to or from it. */
    readonly waypoints: readonly string[];
    /** The stretches out of each waypoint, in the order the links that touch it were made. */
    private readonly out = new Registry<Hop[]>({ what: 'waypoint' });
    /** Every stretch, once each way, by its ends. */
    private readonly byEnds = new Registry<Hop>({ what: 'hop' });

    constructor(props: NavMeshProps) {
        const { links } = props;
        // a waypoint's way on is in the order of the links that touch it, so the old order of search holds
        for (const link of links)
            for (const hop of [link, turned(link)]) {
                this.out.put(hop.from, [...(this.out.find(hop.from) ?? []), hop]);
                this.byEnds.put(`${hop.from}>${hop.to}`, hop);
            }
        this.waypoints = [...this.out.names()];
    }

    /** The waypoints one hop from this one, in the order the links were made. */
    neighbours = (id: string): string[] => (this.out.find(id) ?? []).map((h) => h.to);

    /** The hop from one waypoint to a neighbour, whichever way it was made. */
    hop = (from: string, to: string): Hop | undefined => this.byEnds.find(`${from}>${to}`);

    /** The waypoints from one to another along the fewest hops (both ends included), if there is a way. */
    itinerary = (from: string, to: string): string[] | undefined => {
        if (from === to) return [from];
        const came = new Registry<string>({ what: 'waypoint' });
        came.add(from, from);
        const queue = [from];
        while (queue.length) {
            const here = queue.shift()!;
            for (const next of this.neighbours(here)) {
                if (came.has(next)) continue;
                came.add(next, here);
                queue.push(next);
            }
        }
        if (!came.has(to)) return undefined;
        const path = [to];
        while (path[0] !== from) path.unshift(came.get(path[0]));
        return path;
    };

    /** The hops along a list of waypoints. */
    hopsAlong = (path: readonly string[]): Hop[] => path.slice(1).map((to, i) => this.hop(path[i], to)!);
}
