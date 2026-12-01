/** What has been collected for the last fight, kept for the visit. */
import { writable, get } from 'svelte/store';
import { REWARDS, rewardFor, type RewardId } from '../blackout/rewards';

const KEY = 'collection';

const load = (): RewardId[] => {
	if (typeof sessionStorage === 'undefined') return [];
	try {
		const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? '[]');
		return REWARDS.map((r) => r.id).filter((id) => Array.isArray(saved) && saved.includes(id));
	} catch {
		return [];
	}
};

export const createCollection = () => {
	const held = writable<RewardId[]>(load());
	held.subscribe((value) => {
		if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(KEY, JSON.stringify(value));
	});
	return {
		subscribe: held.subscribe,
		held: () => get(held),
		has: (id: RewardId) => get(held).includes(id),
		/** Take what a district gives. Nothing to take, or already taken: undefined. */
		take: (realm: string) => {
			const reward = rewardFor(realm);
			if (!reward || get(held).includes(reward.id)) return undefined;
			held.update((ids) => [...ids, reward.id]);
			return reward;
		},
		reset: () => held.set([])
	};
};

export const collection = createCollection();
