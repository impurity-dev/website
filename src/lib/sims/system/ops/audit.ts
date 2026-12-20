/**
 * Checks of what the stores hold against what was promised, made over a whole city.
 * Cheap enough to run every few seconds of simulated time.
 */
import { Tally } from '#lib/core/data/tally';
import { Registry } from '#lib/core/lifecycle/registry';
import type { City } from '#lib/sims/system/city';
import { members, read, type Datum, type SetValue } from '#lib/sims/system/merge';
import { SHARDS, SLOTS, slotOf } from '#lib/sims/system/consensus/partition';
import { Ledger } from '#lib/sims/system/services/data/ledger';

/** The member of a shard that has committed the most, which holds the truth after quiet. */
export const truthOf = (city: City, shard: number): Ledger | undefined =>
    city
        .of('ledger')
        .map((id) => city.world.actor<Ledger>(id)!)
        .filter((l) => l.shard === shard && city.world.isUp(l.self))
        .sort((a, b) => b.group.node.commitIndex - a.group.node.commitIndex)[0];

/** Whether this machine has applied everything its shard has committed: only then does its store say what is true. */
const current = (city: City, ledger: Ledger) => ledger.group.node.commitIndex >= city.env.safety.ledger(ledger.group.name).length;

/** The shards that serve a slot, by what each shard's own members hold. More than one is a fault. */
export const owners = (city: City): number[][] =>
    Array.from({ length: SLOTS }, (_, slot) => Array.from({ length: SHARDS }, (_, shard) => shard).filter((shard) => truthOf(city, shard)?.serves(slot)));

/** The shard that now holds a key (the first that serves it; or the one that has it frozen). */
const holderOf = (city: City, key: string): Ledger | undefined => {
    const slot = slotOf(key);
    const shards = Array.from({ length: SHARDS }, (_, shard) => truthOf(city, shard));
    return shards.find((l) => l?.serves(slot)) ?? shards.find((l) => l?.owned.has(slot));
};

/** What every key reads as in the ledger. */
export const ledgerFacts = (city: City): Registry<string> => {
    const facts = new Registry<string>({ what: 'fact' });
    for (let shard = 0; shard < SHARDS; shard++) {
        const ledger = truthOf(city, shard);
        for (const [key, datum] of ledger?.store ?? []) if (ledger!.owned.has(slotOf(key))) facts.put(key, read(datum));
    }
    return facts;
};

/** Acknowledged writes whose id is in no shard's committed log (a move carries a write from one log to another). */
export const lostAcks = (city: City, from = 0): { id: string; key: string }[] =>
    city.env.audit.acked
        .slice(from)
        .filter((w) => !Array.from({ length: SHARDS }, (_, shard) => shard).some((shard) => city.env.safety.has(`ledger-${shard}`, w.id)))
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
    const logs = Array.from({ length: SHARDS }, (_, shard) => {
        const source = truthOf(city, shard);
        return source && current(city, source) ? source.group.node.log.slice(0, source.group.node.commitIndex) : [];
    });
    // a remove may be in another shard's log than the add it removes, once a slot has moved
    const removed = new Set<string>();
    for (const log of logs)
        for (const e of log) {
            const w = (e.data as Committed | undefined)?.write;
            if (w?.kind === 'remove') w.seen?.forEach((t) => removed.add(t));
        }
    for (const log of logs)
        for (const e of log) {
            const { key, write: w } = (e.data as Committed | undefined) ?? {};
            if (!key || w?.kind !== 'add' || !w.tag || removed.has(w.tag)) continue;
            const holder = holderOf(city, key);
            if (!holder || !current(city, holder)) continue;
            const held = holder.store.find(key) as Datum | undefined;
            if (!held || held.kind !== 'set' || !members(held as SetValue).includes(w.element!)) missing.push(`${key} lacks ${w.element} (added as ${w.tag})`);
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
            if (there !== value) out.push(`${id} ${key}: ${there ?? 'nothing'} but the ledger has ${value}`);
        }
    }
    return out;
};

/**
 * Counters that hold less than was acknowledged. Some writes that were never acknowledged
 * (a client gave up, but the write had gone through) may also count, so only less is wrong.
 */
export const lostCounts = (city: City): string[] => {
    const acked = new Tally();
    for (const { key, write } of city.env.audit.acked) if (write.kind === 'increment') acked.add(key, write.by);
    const out: string[] = [];
    for (const [key, owed] of acked) {
        const ledger = holderOf(city, key);
        // a shard with nothing up, or not yet caught up, cannot be judged
        if (!ledger || !current(city, ledger)) continue;
        const held = ledger.store.find(key);
        const total = held?.kind === 'counter' ? Number(read(held)) : 0;
        if (total < owed) out.push(`${key} holds ${total} but ${owed} was acknowledged`);
    }
    return out;
};
