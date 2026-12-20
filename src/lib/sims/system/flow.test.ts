/**
 * How a write travels to everything built from it, and what keeps that true under faults:
 * the log, the stores that read it, the copy in the other region. Ported from the résumé
 * lab's own pipeline, which this engine replaced.
 */
import { describe, expect, it } from 'vitest';
import { disagreements, lostAcks, lostAdds, lostCounts } from '#lib/sims/system/ops/audit';
import { City } from './city';
import { idsOf } from './directory';
import { Network } from '#lib/sims/system/consensus/network';
import { seeded } from './random';
import { SCENARIOS, ScenarioRun } from './scenarios';
import type { Pump } from './services/data/pump';
import { describeIntegration, integration } from '#lib/_test/integration';

const quiesce = (city: City, ms = 40_000) => {
    city.workload.rate = 0;
    city.world.repair();
    city.run(ms);
};

const stores = (city: City) => [...city.of('graph'), ...city.of('search'), ...city.of('mirror'), ...city.of('batch')];

/** Everything that must hold after quiet, with what went wrong if not. */
const problems = (city: City) => [
    ...[...city.env.safety.broken].map(([k, v]) => `${k}: ${v}`),
    ...lostAcks(city).map((w) => `acked write ${w.id} lost`),
    ...lostAdds(city),
    ...lostCounts(city),
    ...disagreements(city, stores(city))
];

describe('a healthy flow', () => {
    integration('carries each write to the log, the graph and the other region, in time', () => {
        const city = new City({ seed: 4 });
        city.run(25_000);
        const done = city.env.journeys.recent.filter((j) => j.mirror !== undefined);
        expect(done.length).toBeGreaterThan(100);
        for (const j of done) {
            expect(j.acked!).toBeGreaterThanOrEqual(j.born);
            expect(j.logged!).toBeGreaterThanOrEqual(j.acked!);
            expect(j.graph!).toBeGreaterThanOrEqual(j.logged!);
        }
        const slow = done.filter((j) => j.graph! - j.born > 1500);
        expect(slow.length / done.length).toBeLessThan(0.02);
        expect(city.alerts).toEqual([]);
        quiesce(city);
        expect(problems(city)).toEqual([]);
    });

    it('holds the promises about drained stores while it runs', () => {
        const city = new City({ seed: 5 });
        city.workload.rate = 3;
        city.run(40_000);
        expect(city.env.safety.checked).toBeGreaterThan(0);
        expect([...city.env.safety.broken]).toEqual([]);
    });
});

describe('consumers', () => {
    it('hand a dead machine’s partitions to another, and apply nothing twice', () => {
        const city = new City({ seed: 6 });
        city.run(15_000);
        const [first] = idsOf('consumers').filter((id) => city.world.actor<Pump>(id)!.holds(city.now).length);
        city.world.kill(first);
        city.run(12_000);
        const held = idsOf('consumers')
            .filter((id) => id !== first)
            .flatMap((id) => city.world.actor<Pump>(id)!.holds(city.now));
        expect(new Set(held).size).toBe(3);
        quiesce(city);
        expect(problems(city)).toEqual([]);
        for (const id of city.of('graph')) expect(city.derived(id)!.doubled).toBe(0);
    });

    integration('set aside what they cannot parse, keep going, and read it again once fixed', () => {
        const city = new City({ seed: 7 });
        city.workload.poison = 0.1;
        city.run(20_000);
        expect(city.env.metrics.deadLettered).toBeGreaterThan(0);
        expect(city.deadLetters).toBeGreaterThan(0);
        city.workload.poison = 0;
        city.run(10_000);
        const lag = Math.max(...city.of('graph').map(city.lag));
        expect(lag).toBeLessThan(40);
        const set = city.deadLetters;
        expect(city.replay()).toBe(set);
        expect(city.env.fixed).toBe(true);
        quiesce(city, 60_000);
        expect(city.deadLetters).toBe(0);
        // what was set aside is now in every store: nothing but the poison was missing
        const seen = city.derived(city.of('graph')[0])!;
        const poisoned = city.env.journeys.recent.filter((j) => j.id.endsWith('!') && j.logged);
        expect(poisoned.length).toBeGreaterThan(0);
        for (const j of poisoned) expect(seen.effects.has(j.id)).toBe(true);
        expect(problems(city).filter((p) => !p.includes('but the ledger has'))).toEqual([]);
    });
});

describe('the log', () => {
    it('is the record: a store that lost its place is taught the log again', () => {
        const city = new City({ seed: 8 });
        city.run(20_000);
        const id = city.of('graph')[0];
        city.derived(id)!.restart();
        quiesce(city);
        expect(city.lag(id)).toBe(0);
        expect(problems(city)).toEqual([]);
    });

    it('is read again in full by rebuild, but not while it has no leader', () => {
        const city = new City({ seed: 9 });
        city.run(20_000);
        expect(city.rebuild()).toBe(true);
        quiesce(city);
        expect(problems(city)).toEqual([]);
        idsOf('log').slice(0, 2).forEach(city.world.kill);
        city.run(3000);
        expect(city.rebuild()).toBe(false);
    });
});

describe('two regions', () => {
    it('keep accepting writes when split, fall apart, and agree when mended', () => {
        const city = new City({ seed: 10 });
        city.run(15_000);
        expect(city.splitRegions(true)).toBe(true);
        expect(city.splitRegions(true)).toBe(false);
        city.run(15_000);
        const west = city.of('mirror')[0];
        expect(city.lag(west)).toBeGreaterThan(20);
        expect(Math.max(...city.of('graph').map(city.lag))).toBeLessThan(40);
        expect(city.splitRegions(false)).toBe(true);
        quiesce(city);
        expect(city.lag(west)).toBe(0);
        expect(problems(city)).toEqual([]);
    });
});

describe('what the safeguards are for', () => {
    it('without them, records take effect twice and older readings win; a rebuild puts it right', () => {
        const city = new City({ seed: 11 });
        city.env.safeguards.idempotency = false;
        city.env.safeguards.ordering = false;
        city.world.network.duplication = 0.3;
        city.world.network.loss = 0.05;
        city.run(30_000);
        const broken = [...city.env.safety.broken.keys()];
        expect(broken).toContain('applied-once');
        quiesce(city);
        city.env.safeguards.idempotency = true;
        city.env.safeguards.ordering = true;
        expect(city.rebuild()).toBe(true);
        quiesce(city, 60_000);
        expect(problems(city)).toEqual([]);
    });

    it('with them, the same storm changes nothing', () => {
        const city = new City({ seed: 11 });
        city.world.network.duplication = 0.3;
        city.world.network.loss = 0.05;
        city.run(30_000);
        quiesce(city);
        expect(problems(city)).toEqual([]);
        for (const id of stores(city)) expect(city.derived(id)!.doubled).toBe(0);
    });
});

describe('the network’s dials', () => {
    it('repeat the data’s messages, never the requests’ or the consensus groups’ own', () => {
        const net = new Network<{ type: string }>({
            machines: ['ledger-0a', 'ledger-0b'],
            random: () => 0.1
        });
        net.duplication = 0.5;
        net.send(0, 'ledger-0a', 'ledger-0b', { type: 'raft' });
        net.send(0, 'ledger-0a', 'ledger-0b', { type: 'req' });
        expect(net.packets).toHaveLength(2);
        net.send(0, 'ledger-0a', 'ledger-0b', { type: 'records' });
        expect(net.packets).toHaveLength(4);
        net.duplication = 0;
        net.send(0, 'ledger-0a', 'ledger-0b', { type: 'records' });
        expect(net.packets).toHaveLength(5);
    });

    it('add time to every hop, and to the bridge besides', () => {
        const city = new City({ seed: 13 });
        const net = city.world.network;
        const [a, b] = ['ledger-0a', 'ledger-0b'];
        const base = net.latency(a, b);
        net.delay = 250;
        expect(net.latency(a, b)).toBeGreaterThan(base + 240);
        const wide = net.latency('relay-a', 'mirror-w');
        net.wideDelay = 600;
        expect(net.latency('relay-a', 'mirror-w')).toBeGreaterThan(wide + 590);
        city.world.repair();
        expect(net.delay + net.wideDelay).toBe(0);
    });
});

describeIntegration('every scenario for the data', () => {
    for (const scenario of SCENARIOS.filter((s) => s.lab === 'pipeline'))
        integration(`${scenario.id} ends safe, drained and converged`, () => {
            const city = new City({ seed: 3 });
            city.run(15_000);
            const playing = new ScenarioRun({ scenario, world: city });
            const length = scenario.steps.at(-1)!.at + 15_000;
            for (let t = 0; t < length; t += 100) {
                city.run(100);
                playing.tick();
            }
            expect(playing.done).toBe(true);
            // a run that switched safeguards off was put right by its own last step
            quiesce(city, 60_000);
            const wrong = problems(city).filter((p) => !(scenario.id === 'poison' && p.includes('ledger has')));
            expect(wrong).toEqual([]);
        });
});

describeIntegration('chaos', () => {
    for (const seed of Array.from({ length: 8 }, (_, i) => i + 1))
        integration(`seed ${seed}: nothing acknowledged is lost or applied twice, and the stores agree afterwards`, () => {
            const city = new City({ seed: seed * 17 });
            const chance = seeded(seed * 313);
            const machines = city.world.machines;
            city.workload.poison = seed % 3 === 0 ? 0.03 : 0;
            for (let t = 6_000; t < 45_000; t += 2_500) {
                city.world.at(t, () => {
                    const r = chance();
                    const net = city.world.network;
                    if (r < 0.25) city.world.kill(machines[Math.floor(chance() * machines.length)]);
                    else if (r < 0.4) city.world.restart(machines[Math.floor(chance() * machines.length)]);
                    else if (r < 0.5) city.splitRegions(chance() < 0.7);
                    else if (r < 0.6) net.duplication = chance() * 0.3;
                    else if (r < 0.7) net.loss = chance() * 0.15;
                    else if (r < 0.8) net.delay = chance() * 300;
                    else if (r < 0.9) city.world.isolate(['a', 'b', 'c'][Math.floor(chance() * 3)] as 'a');
                    else city.world.repair();
                });
            }
            city.run(45_000);
            quiesce(city, 60_000);
            const wrong = problems(city).filter((p) => seed % 3 !== 0 || !p.includes('but the ledger has'));
            expect(wrong, `seed ${seed}`).toEqual([]);
        });
});
