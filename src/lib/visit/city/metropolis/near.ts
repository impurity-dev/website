/** Which wards are near which: the reach of what is lit and alive round the camera. */
import type { WardId } from '#lib/sims/topology';
import { neighbours } from './plan';

/** Wards this many streets from the camera's are lit and alive; the rest stand as stone. */
export const NEAR_STREETS = 2;

/** The wards within `hops` streets of `from`, the west region included. */
const walkWards = (from: WardId, hops: number): Set<WardId> => {
    const seen = new Set<WardId>([from]);
    let edge: WardId[] = [from];
    for (let i = 0; i < hops; i++) {
        edge = edge.flatMap((id) => neighbours(id, true)).filter((id) => !seen.has(id));
        edge.forEach((id) => seen.add(id));
    }
    return seen;
};

const NEAR_OF = new Map<WardId, ReadonlySet<WardId>>();

/**
 * The wards within `hops` streets of one. The usual reach is asked for every frame and changes
 * only with the ward, so it is worked out once per ward and the same set handed back.
 */
export const wardsNear = (from: WardId, hops = NEAR_STREETS): ReadonlySet<WardId> => {
    if (hops !== NEAR_STREETS) return walkWards(from, hops);
    let set = NEAR_OF.get(from);
    if (!set) NEAR_OF.set(from, (set = walkWards(from, hops)));
    return set;
};
