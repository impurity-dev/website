/** What has been read and collected for the last fight, kept for the visit. */
import { writable, get } from 'svelte/store';
import { errandFor, progressOf } from './errands';
import { REWARDS, rewardFor, type Reward, type RewardId } from './rewards';

const KEY = 'collection';
const READ = 'collection-read';

const stored = (key: string): unknown[] => {
	if (typeof sessionStorage === 'undefined') return [];
	try {
		const saved: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]');
		return Array.isArray(saved) ? saved : [];
	} catch {
		return [];
	}
};
const keep = (key: string, value: unknown) => {
	if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, JSON.stringify(value));
};

/** What came of asking for a district's reward. */
export type Taking =
	| { reward: Reward; todo?: undefined }
	/** Not yet: this is what is still to be done. */
	| { reward?: undefined; todo: string }
	/** Nothing here, or already taken. */
	| { reward?: undefined; todo?: undefined };

export const createCollection = () => {
	const saved = stored(KEY);
	const held = writable<RewardId[]>(REWARDS.map((r) => r.id).filter((id) => saved.includes(id)));
	held.subscribe((value) => keep(KEY, value));
	const read = writable<Set<string>>(
		new Set(stored(READ).filter((p): p is string => typeof p === 'string'))
	);
	read.subscribe((value) => keep(READ, [...value]));

	const has = (id: RewardId) => get(held).includes(id);
	/** How far along the errand of a district is; nothing once its reward is held. */
	const errand = (realm: string) => {
		const wanted = errandFor(realm);
		if (!wanted || has(wanted.reward)) return undefined;
		return { ...wanted, ...progressOf(wanted, get(read)) };
	};
	const hand = (reward: Reward) => {
		held.update((ids) => [...ids, reward.id]);
		return reward;
	};

	return {
		subscribe: held.subscribe,
		/** What has been read, as a store: for what shows how far an errand is. */
		reading: { subscribe: read.subscribe },
		held: () => get(held),
		has,
		errand,
		/** Files have been read. */
		note: (paths: readonly string[]) => {
			if (paths.every((path) => get(read).has(path))) return;
			read.update((before) => new Set([...before, ...paths]));
		},
		/** Take what a district gives, once its errand is done. */
		take: (realm: string): Taking => {
			const wanted = errand(realm);
			if (!wanted) return {};
			if (!wanted.ready) return { todo: `${wanted.goal} (${wanted.done} of ${wanted.need})` };
			return { reward: hand(rewardFor(realm)!) };
		},
		/** Hand it over, errand or not. */
		skip: (realm: string): Reward | undefined =>
			errand(realm) ? hand(rewardFor(realm)!) : undefined,
		reset: () => {
			held.set([]);
			read.set(new Set());
		}
	};
};

export type Collected = ReturnType<typeof createCollection>;

export const collection = createCollection();
