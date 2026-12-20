import { describe, expect, it } from 'vitest';
import { disagreements, ledgerFacts, lostAcks, lostAdds, lostCounts, truthOf } from './audit';
import { City } from '#lib/sims/system/city';
import { members, type SetValue } from '#lib/sims/system/merge';

const quiet = (seed: number) => {
    const city = new City({ seed });
    city.run(20_000);
    city.workload.rate = 0;
    city.run(20_000);
    return city;
};

describe('the audit', () => {
    it('finds nothing wrong in a city that has been left alone', () => {
        const city = quiet(31);
        expect(lostAcks(city)).toEqual([]);
        expect(lostAdds(city)).toEqual([]);
        expect(disagreements(city, [...city.of('graph'), ...city.of('mirror')])).toEqual([]);
        expect(ledgerFacts(city).size).toBeGreaterThan(3);
    });

    it('notices a write that was acknowledged but is in no log', () => {
        const city = quiet(32);
        city.env.audit.record('ghost', 'count:hot', { kind: 'increment', node: 'x', by: 1 });
        expect(lostAcks(city).map((w) => w.id)).toEqual(['ghost']);
    });

    it('notices an element put in a set that is not there', () => {
        const city = quiet(33);
        const shard = [0, 1, 2].find((s) => [...(truthOf(city, s)?.store ?? [])].some(([k, d]) => k.startsWith('cart:') && d.kind === 'set'))!;
        const ledger = truthOf(city, shard)!;
        const [key, datum] = [...ledger.store].find(([k, d]) => k.startsWith('cart:') && members(d as SetValue).length)!;
        const held = datum as SetValue;
        const element = members(held)[0];
        // take away something that was added and never removed
        ledger.store.put(key, { ...held, removed: [...held.removed, ...held.adds[element]] });
        expect(lostAdds(city).length).toBeGreaterThan(0);
    });

    it('notices a counter that holds less than was acknowledged', () => {
        const city = quiet(36);
        expect(lostCounts(city)).toEqual([]);
        city.env.audit.record('extra', 'count:hot', {
            kind: 'increment',
            node: 'x',
            by: 1_000_000
        });
        expect(lostCounts(city)).toHaveLength(1);
    });

    it('notices a store that disagrees with the ledger', () => {
        const city = quiet(34);
        city.derived('graph-a')!.facts.clear();
        expect(disagreements(city, ['graph-a']).length).toBeGreaterThan(0);
    });
});
