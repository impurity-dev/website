/** What has been read and collected for the last fight, kept for the visit. */
import { writable, get, type Readable, type Writable } from 'svelte/store';
import { browserStorage, type KeyValueStore } from '#lib/core/storage';
import { errandFor, progressOf } from './errands';
import { REWARDS, rewardFor, type Reward, type RewardId } from './rewards';

const KEY = 'collection';
const READ = 'collection-read';

const stored = (storage: KeyValueStore | undefined, key: string): unknown[] => {
	try {
		const saved: unknown = JSON.parse(storage?.getItem(key) ?? '[]');
		return Array.isArray(saved) ? saved : [];
	} catch {
		return [];
	}
};
const keep = (storage: KeyValueStore | undefined, key: string, value: unknown) =>
	storage?.setItem(key, JSON.stringify(value));

export type CollectionProps = {
	/** Where what is held is kept for the visit; none keeps nothing. */
	storage?: KeyValueStore;
};

/** What came of asking for a district's reward. */
export type Taking =
	| { reward: Reward; todo?: undefined }
	/** Not yet: this is what is still to be done. */
	| { reward?: undefined; todo: string }
	/** Nothing here, or already taken. */
	| { reward?: undefined; todo?: undefined };

/** The rewards held and the files read, kept for the visit (a store of what is held). */
export class Collection {
	private readonly heldIds: Writable<RewardId[]>;
	private readonly read: Writable<Set<string>>;
	/** Subscribe to what is held. */
	readonly subscribe: Writable<RewardId[]>['subscribe'];
	/** What has been read, as a store: for what shows how far an errand is. */
	readonly reading: Readable<Set<string>>;

	constructor(props: CollectionProps = {}) {
		const { storage } = props;
		const saved = stored(storage, KEY);
		this.heldIds = writable<RewardId[]>(
			REWARDS.map((r) => r.id).filter((id) => saved.includes(id))
		);
		this.heldIds.subscribe((value) => keep(storage, KEY, value));
		this.read = writable<Set<string>>(
			new Set(stored(storage, READ).filter((p): p is string => typeof p === 'string'))
		);
		this.read.subscribe((value) => keep(storage, READ, [...value]));
		this.subscribe = this.heldIds.subscribe;
		this.reading = { subscribe: this.read.subscribe };
	}

	held = () => get(this.heldIds);

	has = (id: RewardId) => get(this.heldIds).includes(id);

	/** How far along the errand of a district is; nothing once its reward is held. */
	errand = (realm: string) => {
		const wanted = errandFor(realm);
		if (!wanted || this.has(wanted.reward)) return undefined;
		return { ...wanted, ...progressOf(wanted, get(this.read)) };
	};

	/** Files have been read. */
	note = (paths: readonly string[]) => {
		if (paths.every((path) => get(this.read).has(path))) return;
		this.read.update((before) => new Set([...before, ...paths]));
	};

	/** Take what a district gives, once its errand is done. */
	take = (realm: string): Taking => {
		const wanted = this.errand(realm);
		if (!wanted) return {};
		if (!wanted.ready) return { todo: `${wanted.goal} (${wanted.done} of ${wanted.need})` };
		return { reward: this.hand(rewardFor(realm)!) };
	};

	/** Hand it over, errand or not. */
	skip = (realm: string): Reward | undefined =>
		this.errand(realm) ? this.hand(rewardFor(realm)!) : undefined;

	reset = () => {
		this.heldIds.set([]);
		this.read.set(new Set());
	};

	private hand = (reward: Reward) => {
		this.heldIds.update((ids) => [...ids, reward.id]);
		return reward;
	};
}

export type Collected = Collection;

export const collection = new Collection({ storage: browserStorage('session') });
