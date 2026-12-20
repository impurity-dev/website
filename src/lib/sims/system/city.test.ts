import { describe, expect, it } from 'vitest';
import { disagreements, ledgerFacts, lostAcks, lostAdds, lostCounts } from '#lib/sims/system/ops/audit';
import { City } from './city';
import { seeded } from './random';
import { Ledger } from './services/data/ledger';
import { describeIntegration, integration } from '#lib/_test/integration';

/** Stop the clients, undo every fault, and give everything time to catch up. */
const quiesce = (city: City, ms = 40_000) => {
    city.workload.rate = 0;
    city.world.repair();
    city.run(ms);
};

const leaderOf = (city: City, shard: number) =>
    city
        .of('ledger')
        .map((id) => city.world.actor<Ledger>(id)!)
        .find((l) => l.shard === shard && l.group.leading && city.world.isUp(l.self));

/** Everything that must hold in any city after quiet, with what went wrong if not. */
const problems = (city: City) => [
    ...[...city.env.safety.broken].map(([k, v]) => `${k}: ${v}`),
    ...lostAcks(city).map((w) => `acked write ${w.id} lost`),
    ...lostAdds(city),
    ...lostCounts(city),
    ...disagreements(city, [...city.of('graph'), ...city.of('search'), ...city.of('mirror'), ...city.of('batch')])
];

describe('a healthy city', () => {
    integration('serves everyone, turns nothing away, raises no alert, and every copy agrees', () => {
        const city = new City({ seed: 3 });
        city.run(60_000);
        const { metrics } = city.env;
        expect(metrics.served).toBeGreaterThan(1000);
        expect(metrics.failed).toBe(0);
        expect(metrics.limited).toBe(0);
        expect(metrics.shed.critical + metrics.shed.normal + metrics.shed.bulk).toBe(0);
        expect(metrics.quantile(0.99)).toBeLessThan(400);
        expect(city.alerts).toEqual([]);
        quiesce(city);
        expect(problems(city)).toEqual([]);
        // the whole pipeline moved: a write reached the ledger, the log, the graph and the other region
        expect(ledgerFacts(city).find('count:hot')).toBeDefined();
    });

    it('is the same city twice for one seed', () => {
        const run = (seed: number) => {
            const city = new City({ seed });
            city.run(20_000);
            return `${city.env.metrics.served}/${city.env.metrics.retries}/${[...ledgerFacts(city)].join()}`;
        };
        expect(run(4)).toBe(run(4));
        expect(run(4)).not.toBe(run(5));
    });
});

describe('losing a machine', () => {
    it('moves a shard to another leader, with no write lost and almost nothing failing', () => {
        const city = new City({ seed: 5 });
        city.run(15_000);
        const leader = leaderOf(city, 0)!;
        city.world.kill(leader.self);
        city.run(10_000);
        const next = leaderOf(city, 0)!;
        expect(next.self).not.toBe(leader.self);
        expect(next.group.node.term).toBeGreaterThan(leader.group.node.term);
        expect(city.env.metrics.failed).toBeLessThan(city.env.metrics.served * 0.02);
        quiesce(city);
        expect(problems(city)).toEqual([]);
    });

    it('brings a dead derived store back by teaching it the log again', () => {
        const city = new City({ seed: 6 });
        city.run(20_000);
        city.world.kill('graph-b');
        city.run(10_000);
        city.world.restart('graph-b');
        quiesce(city);
        expect(city.derived('graph-b')!.facts.size).toBeGreaterThan(0);
        expect(problems(city)).toEqual([]);
    });
});

describe('losing a zone', () => {
    for (const zone of ['a', 'b', 'c'] as const) {
        it(`survives the loss of zone ${zone}: every shard still leads, and nothing acknowledged is lost`, () => {
            const city = new City({ seed: 7 });
            city.run(15_000);
            city.world.killZone(zone);
            city.run(15_000);
            for (const shard of [0, 1, 2]) expect(leaderOf(city, shard), `shard ${shard}`).toBeDefined();
            const { metrics } = city.env;
            expect(metrics.served).toBeGreaterThan(metrics.failed * 5);
            city.world.restoreZone(zone);
            quiesce(city);
            expect(problems(city)).toEqual([]);
        });
    }

    it('keeps a leader cut off from the others from committing anything', () => {
        const city = new City({ seed: 8 });
        city.run(15_000);
        const leader = leaderOf(city, 1)!;
        const zone = leader.self.slice(-1) as 'a' | 'b' | 'c';
        const before = leader.group.node.commitIndex;
        city.world.isolate(zone);
        city.run(12_000);
        // the old leader, alone, has not moved the committed log; a leader on the other side has
        expect(leader.group.node.commitIndex).toBe(before);
        const other = leaderOf(city, 1);
        expect(other?.self).not.toBe(leader.self);
        expect(other!.group.node.commitIndex).toBeGreaterThan(before);
        quiesce(city);
        expect(problems(city)).toEqual([]);
    });
});

describe('the other region', () => {
    it('falls behind while the bridge is cut and catches up when it is mended', () => {
        const city = new City({ seed: 9 });
        city.run(15_000);
        city.world.cutBridge();
        city.run(20_000);
        expect(city.lag('mirror-w')).toBeGreaterThan(20);
        // the east carries on regardless
        expect(city.env.metrics.failed).toBe(0);
        quiesce(city);
        expect(city.lag('mirror-w')).toBe(0);
        expect(problems(city)).toEqual([]);
    });
});

describeIntegration('too much work', () => {
    integration('turns away the least important work first and keeps the most important flowing', () => {
        const city = new City({ seed: 10 });
        city.run(10_000);
        city.workload.rate = 700;
        city.run(15_000);
        const { metrics } = city.env;
        const shed = metrics.shed;
        const limited = metrics.limited;
        expect(shed.bulk + limited).toBeGreaterThan(0);
        expect(shed.bulk).toBeGreaterThanOrEqual(shed.normal);
        expect(shed.normal).toBeGreaterThanOrEqual(shed.critical);
        const rate = (p: 'critical' | 'bulk') => metrics.errorRate(p);
        expect(rate('critical')).toBeLessThanOrEqual(rate('bulk'));
        expect([...city.env.safety.broken]).toEqual([]);
        quiesce(city, 60_000);
        expect(problems(city)).toEqual([]);
    });
});

describe('a hot key', () => {
    it('serves most reads from memory in steady running', () => {
        const city = new City({ seed: 11 });
        city.run(30_000);
        const { metrics } = city.env;
        expect(metrics.cacheHits).toBeGreaterThan(metrics.cacheMisses * 0.5);
    });

    it('answers from an old copy, and says so, when the ledger cannot be reached', () => {
        const city = new City({ seed: 12 });
        city.run(15_000);
        // every ledger machine cut off from the rest
        for (const id of city.of('ledger')) city.world.kill(id);
        city.run(12_000);
        expect(city.env.metrics.staleServed).toBeGreaterThan(0);
        quiesce(city);
        expect(problems(city)).toEqual([]);
    });
});

describe('a malformed record', () => {
    it('is set aside after a few tries without holding up the good ones behind it', () => {
        const city = new City({ seed: 13 });
        city.workload.poison = 0.05;
        city.run(40_000);
        expect(city.env.metrics.deadLettered).toBeGreaterThan(0);
        const raised = city.alerts.length + city.history.filter((s) => s.deadLetters > 0).length;
        expect(raised).toBeGreaterThan(0);
        // the others went through
        expect(city.lag('graph-a')).toBeLessThan(60);
        expect(city.derived('graph-a')!.facts.size).toBeGreaterThan(5);
    });
});

describe('writes at the same time from different places', () => {
    it('keeps both of two documents written without knowing of each other', () => {
        const city = new City({ seed: 14 });
        city.run(8_000);
        const write = (id: string, node: string, value: string) =>
            city.accept('ingress-a', {
                id,
                client: node,
                priority: 'critical',
                op: {
                    kind: 'write',
                    key: 'profile:duo',
                    write: { kind: 'document', value, node, seen: {} }
                }
            });
        write('dw1', 'left', 'from-left');
        write('dw2', 'right', 'from-right');
        quiesce(city, 15_000);
        const held = ledgerFacts(city).find('profile:duo')!;
        expect(held).toContain('from-left');
        expect(held).toContain('from-right');
        expect(problems(city)).toEqual([]);
    });

    it('loses no count, and no element put in a cart, under faults', () => {
        const city = new City({ seed: 15 });
        city.run(10_000);
        city.world.kill('platform-a');
        city.run(5_000);
        city.world.killZone('b');
        city.run(10_000);
        city.world.restoreZone('b');
        quiesce(city);
        expect(lostAdds(city)).toEqual([]);
        expect(problems(city)).toEqual([]);
    });
});

describeIntegration('random faults', () => {
    integration('never break a promise, whatever the seed', () => {
        for (let seed = 1; seed <= 12; seed++) {
            const city = new City({ seed: seed * 31 });
            const chance = seeded(seed * 977);
            city.workload.poison = seed % 3 === 0 ? 0.03 : 0;
            const machines = city.world.machines;
            for (let t = 6_000; t < 50_000; t += 3_000) {
                city.world.at(t, () => {
                    const r = chance();
                    if (r < 0.3) city.world.kill(machines[Math.floor(chance() * machines.length)]);
                    else if (r < 0.45) city.world.restart(machines[Math.floor(chance() * machines.length)]);
                    else if (r < 0.55) city.world.killZone(['a', 'b', 'c'][Math.floor(chance() * 3)] as 'a');
                    else if (r < 0.65) city.world.isolate(['a', 'b', 'c'][Math.floor(chance() * 3)] as 'a');
                    else if (r < 0.72) city.world.cutBridge();
                    else if (r < 0.8) city.world.slow(machines[Math.floor(chance() * machines.length)]);
                    else if (r < 0.9) city.world.heal();
                    else city.world.repair();
                });
            }
            city.run(50_000);
            quiesce(city, 60_000);
            const wrong = problems(city).filter((p) => seed % 3 !== 0 || !p.includes('but the ledger has'));
            expect(wrong, `seed ${seed}`).toEqual([]);
        }
    });
});
