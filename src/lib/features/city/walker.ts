import { Machine } from '$lib/core/machine';
import { neighbours } from './plan';
import type { WardId } from '$lib/features/topology';
import { WARDS } from '$lib/features/topology';

type Walk = { type: 'go'; to: WardId };

/**
 * Where the visitor stands in the city: one ward, and from there only the next along a
 * street (the west region is seen across the water, never walked to, until the Blackout).
 * `cd` still goes straight anywhere; this is for looking round the city itself.
 */
export const createWalker = () => {
	const states = {} as Record<WardId, { to: WardId[]; on: { go: (e: Walk) => WardId | void } }>;
	for (const ward of WARDS) {
		states[ward.id] = {
			to: neighbours(ward.id, true),
			on: { go: ({ to }) => (neighbours(ward.id).includes(to) ? to : undefined) }
		};
	}
	const walker = new Machine<WardId, Walk>({ id: 'walker', initial: 'harbour', states });
	walker.start();
	return {
		walker,
		get at() {
			return WARDS.find((w) => walker.is(w.id))!.id;
		},
		/** Go to a neighbouring ward; says whether the street was there. */
		go: (to: WardId) => {
			const before = WARDS.find((w) => walker.is(w.id))!.id;
			walker.send({ type: 'go', to });
			return !walker.is(before);
		},
		/** Back to the harbour, as at the start of a visit. */
		reset: () => {
			walker.stop();
			walker.start();
		}
	};
};

export type Walker = ReturnType<typeof createWalker>;
export const walker = createWalker();
