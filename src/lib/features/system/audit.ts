/**
 * Checks of what the stores hold against what was promised, made over a whole city.
 * Cheap enough to run every few seconds of simulated time.
 */
import type { City } from './city';
import { members, read, type Datum, type SetValue } from './merge';
import { SHARDS, shardOf } from './partition';
import { Ledger } from './services/ledger';

/** The member of a shard that has committed the most, which holds the truth after quiet. */
export const truthOf = (city: City, shard: number): Ledger | undefined =>
	city
		.of('ledger')
		.map((id) => city.world.actor<Ledger>(id)!)
		.filter((l) => l.shard === shard && city.world.isUp(l.self))
		.sort((a, b) => b.group.node.commitIndex - a.group.node.commitIndex)[0];

/** Whether this machine has applied everything its shard has committed: only then does its store say what is true. */
const current = (city: City, ledger: Ledger) =>
	ledger.group.node.commitIndex >= city.env.safety.ledger(ledger.group.name).length;

/** What every key reads as in the ledger. */
export const ledgerFacts = (city: City): Map<string, string> => {
	const facts = new Map<string, string>();
	for (let shard = 0; shard < SHARDS; shard++)
		for (const [key, datum] of truthOf(city, shard)?.store ?? []) facts.set(key, read(datum));
	return facts;
};

/** Acknowledged writes whose id is not in their shard's committed log. */
export const lostAcks = (city: City, from = 0): { id: string; key: string }[] =>
	city.env.audit.acked
		.slice(from)
		.filter((w) => !city.env.safety.has(`ledger-${shardOf(w.key)}`, w.id))
		.map(({ id, key }) => ({ id, key }));

type Committed = {
	key: string;
	write: { kind: string; element?: string; tag?: string; seen?: string[] };
};

/**
 * Elements added to a set and never removed (by a remove that had seen that very add) that
 * are not in the set. An add-wins set must keep every one.
 */
export const lostAdds = (city: City): string[] => {
	const missing: string[] = [];
	for (let shard = 0; shard < SHARDS; shard++) {
		const ledger = truthOf(city, shard);
		if (!ledger || !current(city, ledger)) continue;
		const log = ledger.group.node.log.slice(0, ledger.group.node.commitIndex);
		const removed = new Set<string>();
		for (const e of log) {
			const w = (e.data as Committed | undefined)?.write;
			if (w?.kind === 'remove') w.seen?.forEach((t) => removed.add(t));
		}
		for (const e of log) {
			const { key, write: w } = (e.data as Committed | undefined) ?? {};
			if (!key || w?.kind !== 'add' || !w.tag || removed.has(w.tag)) continue;
			const held = ledger.store.get(key) as Datum | undefined;
			if (!held || held.kind !== 'set' || !members(held as SetValue).includes(w.element!))
				missing.push(`${key} lacks ${w.element} (added as ${w.tag})`);
		}
	}
	return missing;
};

/** Where a store disagrees with the ledger, for a key it should hold. */
export const disagreements = (city: City, ids: readonly string[]): string[] => {
	const truth = ledgerFacts(city);
	const out: string[] = [];
	for (const id of ids) {
		const store = city.derived(id);
		if (!store) continue;
		for (const [key, value] of truth) {
			const there = store.show(key);
			if (there !== value)
				out.push(`${id} ${key}: ${there ?? 'nothing'} but the ledger has ${value}`);
		}
	}
	return out;
};

/**
 * Counters that hold less than was acknowledged. Some writes that were never acknowledged
 * (a client gave up, but the write had gone through) may also count, so only less is wrong.
 */
export const lostCounts = (city: City): string[] => {
	const acked = new Map<string, number>();
	for (const { key, write } of city.env.audit.acked)
		if (write.kind === 'increment') acked.set(key, (acked.get(key) ?? 0) + write.by);
	const out: string[] = [];
	for (const [key, owed] of acked) {
		const ledger = truthOf(city, shardOf(key));
		// a shard with nothing up, or not yet caught up, cannot be judged
		if (!ledger || !current(city, ledger)) continue;
		const held = ledger.store.get(key);
		const total = held?.kind === 'counter' ? Number(read(held)) : 0;
		if (total < owed) out.push(`${key} holds ${total} but ${owed} was acknowledged`);
	}
	return out;
};
