import { describe, expect, it } from 'vitest';
import { stubContext } from '#lib/_test/sim';
import { City } from '#lib/sims/system/city';
import { ledgerMembers } from '#lib/sims/system/directory';
import type { Message, Op } from '#lib/sims/system/messages';
import { homeOf, shardOf, slotOf, SHARDS } from '#lib/sims/system/consensus/partition';
import { Ledger } from './ledger';

const settled = () => {
    const city = new City({ seed: 1 });
    city.run(12_000);
    return city;
};
const leaderOf = (city: City, shard: number) =>
    ledgerMembers(shard)
        .map((id) => city.world.actor<Ledger>(id)!)
        .find((l) => l.group.leading)!;
const send = (city: City, id: string, op: Op) => {
    let result: boolean | undefined;
    city.accept('ingress-a', { id, client: 'c1', op, priority: 'critical' }, (ok) => (result = ok));
    city.run(2000);
    return result;
};
const inc = (key: string, node = 'tester'): Op => ({ kind: 'write', key, write: { kind: 'increment', node, by: 1 } });
const request = (id: string, op: Op, consistency?: 'any'): Message => ({ type: 'req', id, op, priority: 'normal', deadline: 99_999, client: 'c', consistency });

describe('Ledger', () => {
    it('has a leader for each shard once settled, holding its home slots', () => {
        const city = settled();

        for (let shard = 0; shard < SHARDS; shard++) {
            const leader = leaderOf(city, shard);
            expect(leader, `shard ${shard}`).toBeDefined();
            expect([...leader.owned].every((slot) => homeOf(slot) === shard)).toBe(true);
        }
    });

    it('takes a write through consensus, acknowledges it, and every member ends up holding it', () => {
        const city = settled();
        const key = 'count:test';

        expect(send(city, 'w1', inc(key))).toBe(true);
        city.run(2000);
        for (const id of ledgerMembers(shardOf(key))) expect(city.world.actor<Ledger>(id)!.store.has(key), id).toBe(true);
        expect(city.env.audit.acked.map((a) => a.id)).toContain('w1');
    });

    it('reads back what was written', () => {
        const city = settled();
        send(city, 'w1', inc('count:test'));
        send(city, 'w2', inc('count:test', 'tester2'));
        const leader = leaderOf(city, shardOf('count:test'));
        const probe = stubContext(leader.self, city.now);
        leader.receive(probe.ctx, 'cache-a', request('r1', { kind: 'read', key: 'count:test' }));

        const value = (probe.sent[0].message as { value?: string }).value;
        expect(value).toBe('2');
    });

    it('answers a write once however often it is sent under one id', () => {
        const city = settled();
        send(city, 'w1', inc('count:test'));
        const before = city.env.metrics.dedupedWrites;
        const leader = leaderOf(city, shardOf('count:test'));
        const probe = stubContext(leader.self, city.now);
        leader.receive(probe.ctx, 'platform-a', request('w1', inc('count:test')));

        expect(probe.sent[0].message).toMatchObject({ ok: true });
        expect(city.env.metrics.dedupedWrites).toBe(before + 1);
        expect(leader.store.find('count:test')).toMatchObject({ up: { tester: 1 } });
    });

    it('says where a slot is when it is not held here', () => {
        const city = settled();
        const key = 'count:test';
        const other = (shardOf(key) + 1) % SHARDS;
        const stranger = leaderOf(city, other);
        const probe = stubContext(stranger.self, city.now);
        stranger.receive(probe.ctx, 'platform-a', request('r1', { kind: 'read', key }));

        expect(probe.sent[0].message).toMatchObject({ ok: false, error: 'moved', shard: shardOf(key) });
        expect(stranger.serves(slotOf(key))).toBe(false);
    });

    it('turns a write or a strong read away from a member that does not lead, naming the leader', () => {
        const city = settled();
        const key = 'count:test';
        const follower = ledgerMembers(shardOf(key))
            .map((id) => city.world.actor<Ledger>(id)!)
            .find((l) => !l.group.leading)!;
        const probe = stubContext(follower.self, city.now);
        follower.receive(probe.ctx, 'platform-a', request('w9', inc(key)));
        follower.receive(probe.ctx, 'platform-a', request('r9', { kind: 'read', key }));

        expect(probe.sent.map((s) => s.message)).toMatchObject([
            { ok: false, error: 'not-leader', leader: leaderOf(city, shardOf(key)).self },
            { ok: false, error: 'not-leader' }
        ]);
    });

    it('lets a read that accepts a stale copy be answered by a follower, marked stale', () => {
        const city = settled();
        const key = 'count:test';
        const follower = ledgerMembers(shardOf(key))
            .map((id) => city.world.actor<Ledger>(id)!)
            .find((l) => !l.group.leadingNow(city.now))!;
        const probe = stubContext(follower.self, city.now);
        follower.receive(probe.ctx, 'cache-a', request('r1', { kind: 'read', key }, 'any'));

        expect(probe.sent[0].message).toMatchObject({ ok: true, stale: true });
    });

    it('comes back after a crash knowing its slots from the start, with its data rebuilt from the log', () => {
        const city = settled();
        send(city, 'w1', inc('count:test'));
        const ledger = leaderOf(city, shardOf('count:test'));
        ledger.owned.delete(slotOf('count:test'));
        ledger.restart(stubContext(ledger.self, city.now).ctx);

        expect(ledger.store.size).toBe(0);
        expect(ledger.owned.has(slotOf('count:test'))).toBe(true);
    });
});
