import { describe, expect, it } from 'vitest';
import { disagreements, ledgerFacts, lostAcks, lostAdds, lostCounts } from '#lib/sims/system/ops/audit';
import { City } from './city';
import type { Message } from './messages';
import { homeOf, SHARDS, slotOf } from '#lib/sims/system/consensus/partition';
import { seeded } from './random';
import { Ledger } from './services/data/ledger';
import { describeIntegration, integration } from '#lib/_test/integration';

const quiesce = (city: City, ms = 40_000) => {
    city.workload.rate = 0;
    city.world.repair();
    city.run(ms);
};

const problems = (city: City) => [
    ...[...city.env.safety.broken].map(([k, v]) => `${k}: ${v}`),
    ...lostAcks(city).map((w) => `acked write ${w.id} lost`),
    ...lostAdds(city),
    ...lostCounts(city),
    ...disagreements(city, [...city.of('graph'), ...city.of('search'), ...city.of('mirror')])
];

const slot = slotOf('count:hot');
const from = homeOf(slot);
const to = (from + 1) % SHARDS;

const leaderOf = (city: City, shard: number) =>
    city
        .of('ledger')
        .map((id) => city.world.actor<Ledger>(id)!)
        .find((l) => l.shard === shard && l.group.leading && city.world.isUp(l.self));

/** Run until the control plane has no move in progress. */
const settle = (city: City, limit = 60_000) => {
    for (let t = 0; t < limit; t += 250) {
        city.run(250);
        const c = city.controlView();
        if (c && !c.slots.move && !c.slots.even) return;
    }
};

describe('moving a slot to another shard', () => {
    it('lands it there, with its data, and the old shard lets go', () => {
        const city = new City({ seed: 3 });
        city.run(20_000);
        const held = ledgerFacts(city).find('count:hot');
        expect(held).toBeDefined();
        expect(city.slotOwners()[slot]).toEqual([from]);
        expect(city.moveSlot(slot, to)).toMatchObject({ ok: true });
        settle(city);
        expect(city.slotOwners()[slot]).toEqual([to]);
        expect(city.controlView()!.slots.owners[slot]).toBe(to);
        expect(city.controlView()!.slots.version).toBe(1);
        const old = leaderOf(city, from)!;
        expect(old.store.has('count:hot')).toBe(false);
        expect(old.owned.has(slot)).toBe(false);
        expect(leaderOf(city, to)!.store.has('count:hot')).toBe(true);
        quiesce(city);
        expect(Number(ledgerFacts(city).find('count:hot'))).toBeGreaterThanOrEqual(Number(held));
        expect(problems(city)).toEqual([]);
    });

    integration('keeps serving the whole time: callers are sent on, and nothing acknowledged is lost', () => {
        const city = new City({ seed: 5 });
        city.run(15_000);
        const failedBefore = city.env.metrics.failed;
        const servedBefore = city.env.metrics.served;
        city.moveSlot(slot, to);
        settle(city);
        city.run(10_000);
        expect(city.env.metrics.served - servedBefore).toBeGreaterThan(150);
        expect(city.env.metrics.failed - failedBefore).toBeLessThan((city.env.metrics.served - servedBefore) * 0.02);
        quiesce(city);
        expect(problems(city)).toEqual([]);
    });

    it('answers a caller who comes to the old shard with where it went', () => {
        const city = new City({ seed: 5 });
        city.run(15_000);
        city.moveSlot(slot, to);
        settle(city);
        city.run(2000);
        const heard: Message[] = [];
        city.world.install('registry-a', { receive: (_c, _f, m) => void heard.push(m) });
        const old = leaderOf(city, from)!;
        city.world.network.send(city.now, 'registry-a', old.self, {
            type: 'req',
            id: 'probe',
            op: { kind: 'read', key: 'count:hot' },
            priority: 'critical',
            deadline: city.now + 5000,
            client: 'probe'
        });
        city.run(300);
        expect(heard.find((m) => m.type === 'res' && m.id === 'probe')).toMatchObject({
            ok: false,
            error: 'moved',
            shard: to
        });
    });

    it('takes a write repeated after the move once: the new shard knows what the old one took', () => {
        const city = new City({ seed: 5 });
        city.run(15_000);
        const heard: Message[] = [];
        city.world.install('registry-a', { receive: (_c, _f, m) => void heard.push(m) });
        city.workload.rate = 0;
        const write = (shard: number, id: string) =>
            city.world.network.send(city.now, 'registry-a', leaderOf(city, shard)!.self, {
                type: 'req',
                id,
                op: {
                    kind: 'write',
                    key: 'count:hot',
                    write: { kind: 'increment', node: 'probe', by: 1 }
                },
                priority: 'critical',
                deadline: city.now + 5000,
                client: 'probe'
            });
        const total = () => Number(ledgerFacts(city).find('count:hot'));
        city.run(5000);
        const base = total();
        write(from, 'once-only');
        city.run(500);
        expect(total()).toBe(base + 1);
        city.moveSlot(slot, to);
        settle(city);
        write(to, 'once-only');
        city.run(500);
        expect(heard.filter((m) => m.type === 'res' && m.id === 'once-only' && m.ok)).toHaveLength(2);
        expect(total()).toBe(base + 1);
    });

    it('is not started twice, nor for a slot already there, nor for nothing', () => {
        const city = new City({ seed: 5 });
        city.run(15_000);
        expect(city.moveSlot(slot, from)).toMatchObject({ ok: false });
        expect(city.moveSlot(99, 0)).toMatchObject({ ok: false });
        expect(city.moveSlot(0, 7)).toMatchObject({ ok: false });
        expect(city.moveSlot(slot, to)).toMatchObject({ ok: true });
        city.run(300);
        expect(city.moveSlot(slot, to)).toMatchObject({ ok: false });
    });

    integration('goes on when the old shard loses its leader in the middle, and loses nothing', () => {
        const city = new City({ seed: 8 });
        city.run(15_000);
        city.moveSlot(slot, to);
        city.run(400);
        city.world.kill(leaderOf(city, from)!.self);
        settle(city);
        expect(city.slotOwners()[slot]).toEqual([to]);
        quiesce(city, 60_000);
        expect(problems(city)).toEqual([]);
    });

    it('goes on when the new shard loses its leader in the middle', () => {
        const city = new City({ seed: 9 });
        city.run(15_000);
        city.moveSlot(slot, to);
        city.run(1500);
        city.world.kill(leaderOf(city, to)!.self);
        settle(city);
        // the shard elects a new leader before anyone can say it serves the slot
        city.run(5_000);
        expect(city.slotOwners()[slot]).toEqual([to]);
        quiesce(city, 60_000);
        expect(problems(city)).toEqual([]);
    });

    it('goes on when the control plane loses its leader in the middle', () => {
        const city = new City({ seed: 10 });
        city.run(15_000);
        city.moveSlot(slot, to);
        city.run(600);
        city.world.kill(city.controlLeader()!.self);
        settle(city);
        expect(city.slotOwners()[slot]).toEqual([to]);
        quiesce(city, 60_000);
        expect(problems(city)).toEqual([]);
    });
});

describe('evening out', () => {
    it('moves slots one at a time until each shard has its share', () => {
        const city = new City({ seed: 11 });
        city.run(15_000);
        for (const s of [0, 3]) {
            if (homeOf(s) === 0) {
                city.moveSlot(s, 1);
                settle(city);
            }
        }
        const counts = () => Array.from({ length: SHARDS }, (_, shard) => city.controlView()!.slots.countOf(shard));
        expect(Math.max(...counts()) - Math.min(...counts())).toBeGreaterThan(1);
        expect(city.evenOut()).toMatchObject({ ok: true });
        settle(city, 120_000);
        expect(Math.max(...counts()) - Math.min(...counts())).toBeLessThanOrEqual(1);
        expect(city.controlView()!.slots.even).toBe(false);
        quiesce(city);
        expect(problems(city)).toEqual([]);
    });
});

describeIntegration('moves under random faults', () => {
    integration('never break a promise, whatever the seed', () => {
        for (let seed = 1; seed <= 8; seed++) {
            const city = new City({ seed: seed * 41 });
            const chance = seeded(seed * 313);
            const machines = city.world.machines;
            for (let t = 7_000; t < 60_000; t += 2_500) {
                city.world.at(t, () => {
                    const r = chance();
                    if (r < 0.35) city.moveSlot(Math.floor(chance() * 12), Math.floor(chance() * SHARDS));
                    else if (r < 0.4) city.evenOut();
                    else if (r < 0.6) city.world.kill(machines[Math.floor(chance() * machines.length)]);
                    else if (r < 0.75) city.world.restart(machines[Math.floor(chance() * machines.length)]);
                    else if (r < 0.85) city.world.isolate(['a', 'b', 'c'][Math.floor(chance() * 3)] as 'a');
                    else city.world.heal();
                });
            }
            city.run(60_000);
            quiesce(city, 90_000);
            expect(problems(city), `seed ${seed}`).toEqual([]);
            // every slot ends up served by exactly one shard
            expect(
                city.slotOwners().filter((s) => s.length !== 1),
                `seed ${seed}`
            ).toEqual([]);
        }
    });
});
