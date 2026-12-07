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
import { turnedAbout, type Leg } from './legs';

/** A stretch from one waypoint to the next, with the legs that make it. */
export type Hop = { from: string; to: string; legs: Leg[] };

export type Mesh = {
	/** Every waypoint that has a way to or from it. */
	waypoints: readonly string[];
	/** The waypoints one hop from this one, in the order the links were made. */
	neighbours: (id: string) => string[];
	/** The hop from one waypoint to a neighbour, whichever way it was made. */
	hop: (from: string, to: string) => Hop | undefined;
	/** The waypoints from one to another along the fewest hops (both ends included), if there is a way. */
	itinerary: (from: string, to: string) => string[] | undefined;
	/** The hops along a list of waypoints. */
	hopsAlong: (path: readonly string[]) => Hop[];
};

/** A mesh made from links, each one stretch between two waypoints, walkable either way. */
export const createMesh = (links: readonly Hop[]): Mesh => {
	/** Every stretch, once each way, in the order they were made. */
	const hops: Hop[] = links.flatMap((l) => [
		l,
		{ from: l.to, to: l.from, legs: turnedAbout(l.legs) }
	]);
	const out = new Map<string, Hop[]>();
	// a waypoint's way on is in the order of the links that touch it, so the old order of search holds
	for (const link of links)
		for (const hop of [link, { from: link.to, to: link.from, legs: turnedAbout(link.legs) }])
			out.set(hop.from, [...(out.get(hop.from) ?? []), hop]);
	const byEnds = new Map(hops.map((h) => [`${h.from}>${h.to}`, h]));
	const hop = (from: string, to: string) => byEnds.get(`${from}>${to}`);
	return {
		waypoints: [...out.keys()],
		neighbours: (id) => (out.get(id) ?? []).map((h) => h.to),
		hop,
		itinerary: (from, to) => {
			if (from === to) return [from];
			const came = new Map<string, string>([[from, from]]);
			const queue = [from];
			while (queue.length) {
				const here = queue.shift()!;
				for (const next of (out.get(here) ?? []).map((h) => h.to)) {
					if (came.has(next)) continue;
					came.set(next, here);
					queue.push(next);
				}
			}
			if (!came.has(to)) return undefined;
			const path = [to];
			while (path[0] !== from) path.unshift(came.get(path[0])!);
			return path;
		},
		hopsAlong: (path) => path.slice(1).map((to, i) => hop(path[i], to)!)
	};
};
