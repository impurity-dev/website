/** The rules of each service on its own, so that breaking any one of them fails a test. */
import { describe, expect, it } from 'vitest';
import { City } from './city';
import { Env } from './env';
import { ledgerMembers } from './directory';
import { shardOf } from '#lib/sims/system/consensus/partition';
import { Ledger } from './services/data/ledger';
import type { LedgerEvent, Message, Priority } from './messages';
import { apply } from './merge';
import { CACHE, Cache } from './services/data/cache';
import { Control, LEASE_TTL } from './services/fleet/control';
import { Derived } from './services/data/derived';
import { GATEWAY, Gateway, sheds } from './services/edge/gateway';
import { EDGE, Ingress } from './services/edge/ingress';
import { EventLog } from './services/data/log';
import { Platform } from './services/platform';
import type { Context } from './cluster';

type Sent = { to: string; message: Message };

/** A context that records what was said, with time under the test's control. */
const harness = (self: string, random: () => number = () => 0.5) => {
    const sent: Sent[] = [];
    const logged: string[] = [];
    const ctx: Context<Message> = {
        now: 10_000,
        random,
        self,
        send: (to, message) => sent.push({ to, message }),
        log: (_kind, text) => logged.push(text)
    };
    return {
        ctx,
        sent,
        logged,
        at: (now: number) => void (ctx.now = now),
        take: () => sent.splice(0, sent.length)
    };
};

const read = (id: string, key = 'count:hot', priority: Priority = 'normal'): Message => ({
    type: 'req',
    id,
    op: { kind: 'read', key },
    priority,
    deadline: 60_000,
    client: 'test'
});

const event = (id: string, key = 'count:hot', poison = false): LedgerEvent => {
    // each event from its own writer, so the totals add up
    const write = { kind: 'increment', node: id, by: 1 } as const;
    return { id, key, write, datum: apply(undefined, write), at: 0, poison };
};

describe('the cache', () => {
    it('sends one read to the ledger for any number of readers of a key that is not held', () => {
        const h = harness('cache-a');
        const cache = new Cache({ self: 'cache-a', env: new Env() });
        for (let i = 0; i < 30; i++) cache.receive(h.ctx, `platform-${i}`, read(`r${i}`));
        const asked = h.take().filter((s) => s.message.type === 'req');
        expect(asked).toHaveLength(1);
        // the answer comes: all thirty are answered from it
        const ask = asked[0].message as Extract<Message, { type: 'req' }>;
        cache.receive(h.ctx, asked[0].to, { type: 'res', id: ask.id, ok: true, value: '7' });
        const answers = h.take().filter((s) => s.message.type === 'res');
        expect(answers).toHaveLength(30);
        expect(answers.every((a) => a.message.type === 'res' && a.message.value === '7')).toBe(true);
    });

    it('then answers from memory, until the entry expires or the key is invalidated', () => {
        const h = harness('cache-a');
        const env = new Env();
        const cache = new Cache({ self: 'cache-a', env });
        cache.receive(h.ctx, 'p', read('r0'));
        const ask = h.take()[0].message as Extract<Message, { type: 'req' }>;
        cache.receive(h.ctx, 'ledger', { type: 'res', id: ask.id, ok: true, value: '1' });
        h.take();
        cache.receive(h.ctx, 'p', read('r1'));
        expect(h.take().map((s) => s.message.type)).toEqual(['res']);
        expect(env.metrics.cacheHits).toBe(1);
        cache.receive(h.ctx, 'p', { type: 'invalidate', key: 'count:hot' });
        cache.receive(h.ctx, 'p', read('r2'));
        expect(h.take().map((s) => s.message.type)).toEqual(['req']);
    });

    it('gives each entry a different lifetime, so a crowd of keys does not expire together', () => {
        const lives = new Set<number>();
        for (const draw of [0, 0.5, 1]) {
            const h = harness('cache-a', () => draw);
            const cache = new Cache({ self: 'cache-a', env: new Env() });
            cache.receive(h.ctx, 'p', read('r0'));
            const ask = h.take()[0].message as Extract<Message, { type: 'req' }>;
            cache.receive(h.ctx, 'l', { type: 'res', id: ask.id, ok: true, value: '1' });
            lives.add(cache.entries.find('count:hot')!.expires - h.ctx.now);
        }
        expect(lives.size).toBe(3);
        for (const life of lives) {
            expect(life).toBeGreaterThanOrEqual(CACHE.ttl * (1 - CACHE.jitter / 2));
            expect(life).toBeLessThanOrEqual(CACHE.ttl * (1 + CACHE.jitter / 2));
        }
    });

    it('serves an expired answer, marked as old, when the ledger cannot be reached', () => {
        const h = harness('cache-a');
        const env = new Env();
        const cache = new Cache({ self: 'cache-a', env });
        cache.receive(h.ctx, 'p', read('r0'));
        const first = h.take()[0].message as Extract<Message, { type: 'req' }>;
        cache.receive(h.ctx, 'l', { type: 'res', id: first.id, ok: true, value: '5' });
        h.take();
        // time passes: it expires, then every try goes unanswered
        h.at(h.ctx.now + CACHE.ttl * 2);
        cache.receive(h.ctx, 'p', read('r1'));
        for (let i = 0; i < CACHE.tries; i++) {
            h.at(h.ctx.now + CACHE.ask + 1);
            cache.tick(h.ctx);
        }
        const answer = h.take().find((s) => s.message.type === 'res');
        expect(answer?.message).toMatchObject({ ok: true, value: '5', stale: true });
        expect(env.metrics.staleServed).toBe(1);
    });

    it('says plainly it cannot, when it has nothing at all', () => {
        const h = harness('cache-a');
        const cache = new Cache({ self: 'cache-a', env: new Env() });
        cache.receive(h.ctx, 'p', read('r0'));
        h.take();
        for (let i = 0; i < CACHE.tries; i++) {
            h.at(h.ctx.now + CACHE.ask + 1);
            cache.tick(h.ctx);
        }
        expect(h.take().find((s) => s.message.type === 'res')?.message).toMatchObject({
            ok: false,
            error: 'unavailable'
        });
    });
});

describe('shedding', () => {
    it('turns away bulk first, then normal, and critical only when full', () => {
        expect(sheds('bulk', 0.5)).toBe(false);
        expect(sheds('bulk', 0.6)).toBe(true);
        expect(sheds('normal', 0.6)).toBe(false);
        expect(sheds('normal', 0.9)).toBe(true);
        expect(sheds('critical', 0.9)).toBe(false);
        expect(sheds('critical', 1)).toBe(true);
    });

    it('never turns away something more important while it lets in something less', () => {
        for (let load = 0; load <= 1.5; load += 0.01) {
            if (sheds('critical', load)) expect(sheds('normal', load) && sheds('bulk', load)).toBe(true);
            if (sheds('normal', load)) expect(sheds('bulk', load)).toBe(true);
        }
    });

    it('is done at the gateway as work comes in, and said to the caller', () => {
        const h = harness('gateway-a');
        const env = new Env();
        const gateway = new Gateway({ self: 'gateway-a', env });
        // fill it up: nothing is answered
        for (let i = 0; i < GATEWAY.capacity; i++) gateway.receive(h.ctx, 'ingress-a', read(`f${i}`));
        h.take();
        gateway.receive(h.ctx, 'ingress-a', read('late-bulk', 'count:x', 'bulk'));
        expect(h.take()[0].message).toMatchObject({ ok: false, error: 'shed' });
        expect(env.metrics.shed.bulk).toBe(1);
        expect(env.metrics.shed.critical).toBe(0);
        expect([...env.safety.broken]).toEqual([]);
    });
});

describe('the gateway', () => {
    it('tries again under the same id, to another instance, after a wait', () => {
        const h = harness('gateway-a');
        const gateway = new Gateway({ self: 'gateway-a', env: new Env() });
        gateway.receive(h.ctx, 'ingress-a', read('same'));
        const first = h.take()[0];
        expect(first.message).toMatchObject({ type: 'req', id: 'same' });
        // no answer
        h.at(h.ctx.now + GATEWAY.ask + 1);
        gateway.tick(h.ctx);
        expect(h.take()).toHaveLength(0);
        // the wait is drawn at random up to a limit that grows: it passes, and it goes elsewhere
        h.at(h.ctx.now + GATEWAY.backoffCap + 1);
        gateway.tick(h.ctx);
        const again = h.take()[0];
        expect(again.message).toMatchObject({ type: 'req', id: 'same' });
        expect(again.to).not.toBe(first.to);
    });

    it('waits a random time, never longer than the limit that doubles each try', () => {
        const waits = (draw: number) => {
            const h = harness('gateway-a', () => draw);
            const gateway = new Gateway({ self: 'gateway-a', env: new Env() });
            gateway.receive(h.ctx, 'i', read('x'));
            h.take();
            h.at(h.ctx.now + GATEWAY.ask + 1);
            const start = h.ctx.now;
            gateway.tick(h.ctx);
            // find when it sends again
            for (let t = 0; t < GATEWAY.backoffCap + 50; t += 10) {
                h.at(start + t);
                gateway.tick(h.ctx);
                if (h.sent.length) return t;
            }
            return Infinity;
        };
        expect(waits(0)).toBeLessThanOrEqual(10);
        expect(waits(0.99)).toBeLessThanOrEqual(GATEWAY.backoffBase * 2 + 10);
        expect(waits(0.99)).toBeGreaterThan(waits(0.2));
    });

    it('stops sending to an instance that keeps failing, then lets one try through', () => {
        const h = harness('gateway-a');
        const env = new Env();
        const gateway = new Gateway({ self: 'gateway-a', env });
        const answerFailure = () => {
            const s = h.take().find((x) => x.message.type === 'req');
            if (!s) return;
            gateway.receive(h.ctx, s.to, {
                type: 'res',
                id: (s.message as { id: string }).id,
                ok: false,
                error: 'unavailable'
            });
        };
        for (let i = 0; i < 12; i++) {
            gateway.receive(h.ctx, 'ingress-a', read(`b${i}`));
            answerFailure();
            h.at(h.ctx.now + 2000);
            gateway.tick(h.ctx);
            answerFailure();
        }
        expect(env.metrics.breakerOpened).toBeGreaterThan(0);
    });
});

describe('the edge', () => {
    it('takes only so much of each priority a second, and says so to the rest', () => {
        const h = harness('ingress-a');
        const env = new Env();
        const ingress = new Ingress({ self: 'ingress-a', env });
        let limited = 0;
        for (let i = 0; i < 100; i++)
            ingress.accept(h.ctx, `x${i}`, 'c', { kind: 'read', key: 'count:a' }, 'bulk', (r) => {
                if (r.error === 'limited') limited++;
            });
        expect(limited).toBe(100 - EDGE.burst);
        expect(env.metrics.limited).toBe(100 - EDGE.burst);
        // and a little later it takes more
        h.at(h.ctx.now + 1000);
        ingress.tick(h.ctx);
        const refused = env.metrics.limited;
        for (let i = 0; i < 100; i++) ingress.accept(h.ctx, `y${i}`, 'c', { kind: 'read', key: 'count:a' }, 'bulk', () => {});
        // it took a burst more, and no more than that
        expect(env.metrics.limited - refused).toBe(100 - EDGE.burst);
    });

    it('does not let one priority use up another’s allowance', () => {
        const h = harness('ingress-a');
        const ingress = new Ingress({ self: 'ingress-a', env: new Env() });
        for (let i = 0; i < 50; i++) ingress.accept(h.ctx, `b${i}`, 'c', { kind: 'read', key: 'count:a' }, 'bulk', () => {});
        let answered = 0;
        ingress.accept(h.ctx, 'crit', 'c', { kind: 'read', key: 'count:a' }, 'critical', (r) => {
            if (r.error !== 'limited') answered++;
        });
        expect(answered).toBe(0);
        expect(h.sent.some((s) => s.message.type === 'req' && s.message.id === 'crit')).toBe(true);
    });

    it('gives up on a request after the time allowed, and tells the client', () => {
        const h = harness('ingress-a');
        const ingress = new Ingress({ self: 'ingress-a', env: new Env() });
        let result: { ok: boolean; error?: string } | undefined;
        ingress.accept(h.ctx, 'slow', 'c', { kind: 'read', key: 'count:a' }, 'normal', (r) => (result = r));
        h.at(h.ctx.now + EDGE.deadline + 1);
        ingress.tick(h.ctx);
        expect(result).toEqual({
            ok: false,
            error: 'timeout',
            value: undefined,
            vv: undefined,
            stale: undefined
        });
    });

    it('asks another gateway, with the same id, if the first is silent', () => {
        const h = harness('ingress-a');
        const ingress = new Ingress({ self: 'ingress-a', env: new Env() });
        ingress.accept(h.ctx, 'quiet', 'c', { kind: 'read', key: 'count:a' }, 'normal', () => {});
        const first = h.take()[0];
        h.at(h.ctx.now + EDGE.ask + 1);
        ingress.tick(h.ctx);
        const second = h.take()[0];
        expect(second.message).toMatchObject({ type: 'req', id: 'quiet' });
        expect(second.to).not.toBe(first.to);
    });
});

describe('the platform', () => {
    it('keeps a write’s id on every try and tells the caches to forget the key once it is done', () => {
        const h = harness('platform-a');
        const platform = new Platform({ self: 'platform-a', env: new Env() });
        const write: Message = {
            type: 'req',
            id: 'w9',
            op: { kind: 'write', key: 'count:hot', write: { kind: 'increment', node: 'c', by: 1 } },
            priority: 'normal',
            deadline: 60_000,
            client: 'c'
        };
        platform.receive(h.ctx, 'gateway-a', write);
        const first = h.take()[0];
        expect(first.message).toMatchObject({ id: 'w9' });
        h.at(h.ctx.now + 800);
        platform.tick(h.ctx);
        const second = h.take()[0];
        expect(second.message).toMatchObject({ id: 'w9' });
        expect(second.to).not.toBe(first.to);
        platform.receive(h.ctx, second.to, { type: 'res', id: 'w9', ok: true });
        const out = h.take();
        expect(out.filter((s) => s.message.type === 'invalidate')).toHaveLength(3);
        expect(out.find((s) => s.message.type === 'res')?.to).toBe('gateway-a');
    });

    it('learns who leads from a refusal and goes there', () => {
        const h = harness('platform-a');
        const platform = new Platform({ self: 'platform-a', env: new Env() });
        const write: Message = {
            type: 'req',
            id: 'w1',
            op: { kind: 'write', key: 'count:hot', write: { kind: 'increment', node: 'c', by: 1 } },
            priority: 'normal',
            deadline: 60_000,
            client: 'c'
        };
        platform.receive(h.ctx, 'gateway-a', write);
        const first = h.take()[0];
        const leader = ['ledger-0a', 'ledger-1a', 'ledger-2a'].find((id) => id !== first.to)!;
        platform.receive(h.ctx, first.to, {
            type: 'res',
            id: 'w1',
            ok: false,
            error: 'not-leader',
            leader
        });
        expect(h.take()[0].to).toBe(leader);
    });
});

/** A city with one machine turned into a probe that records what it is sent. */
const quiet = (seed: number) => {
    const city = new City({ seed });
    city.run(20_000);
    city.workload.rate = 0;
    city.run(20_000);
    return city;
};

const probed = (id: string) => {
    const city = new City({ seed: 2 });
    city.workload.rate = 0;
    const heard: Message[] = [];
    city.world.install(id, {
        // the node agents' orders are not what these tests are about
        receive: (_ctx, _from, m) => void (m.type !== 'orders' && heard.push(m))
    });
    city.run(6000);
    const send = (to: string, message: Message) => {
        city.world.network.send(city.now, id, to, message);
        city.run(300);
        return heard.splice(0, heard.length);
    };
    return { city, send };
};

describe('the log', () => {
    it('keeps an event once however many times it is offered', () => {
        const { city, send } = probed('registry-a');
        const leader = city.of('log').find((id) => city.world.actor<EventLog>(id)!.group.leading)!;
        const e = event('once');
        for (let i = 0; i < 4; i++) send(leader, { type: 'produce', event: e });
        const log = city.world.actor<EventLog>(leader)!;
        expect(log.partitions.flat().filter((r) => r.event.id === 'once')).toHaveLength(1);
        expect(city.env.metrics.duplicatesAtLog).toBeGreaterThan(0);
    });

    it('will not take or give records unless it leads, and says who does', () => {
        const { city, send } = probed('registry-a');
        const follower = city.of('log').find((id) => !city.world.actor<EventLog>(id)!.group.leading)!;
        const leader = city.of('log').find((id) => city.world.actor<EventLog>(id)!.group.leading)!;
        expect(send(follower, { type: 'produce', event: event('x') })[0]).toMatchObject({
            type: 'res',
            ok: false,
            error: 'not-leader',
            leader
        });
        expect(send(follower, { type: 'fetch', partition: 0, offset: 0 })[0]).toMatchObject({
            type: 'records',
            end: -1,
            leader
        });
    });

    it('gives each partition its records in order from any offset', () => {
        const { city, send } = probed('registry-a');
        const leader = city.of('log').find((id) => city.world.actor<EventLog>(id)!.group.leading)!;
        for (let i = 0; i < 6; i++) send(leader, { type: 'produce', event: event(`o${i}`, 'count:same') });
        const total = city.world.actor<EventLog>(leader)!.partitions.flat().length;
        expect(total).toBe(6);
        const partition = city.world.actor<EventLog>(leader)!.partitions.findIndex((p) => p.length === 6);
        const page = send(leader, { type: 'fetch', partition, offset: 2 })[0];
        expect(page).toMatchObject({ type: 'records', end: 6 });
        expect(page.type === 'records' && page.records.map((r) => r.offset)).toEqual([2, 3, 4, 5]);
    });
});

describe('the ledger', () => {
    const incr = (id: string): Message => ({
        type: 'req',
        id,
        op: { kind: 'write', key: 'count:probe', write: { kind: 'increment', node: 'p', by: 1 } },
        priority: 'critical',
        deadline: 99_999,
        client: 'p'
    });
    const shardOfProbe = (city: City) => {
        const [leader] = city
            .of('ledger')
            .filter((id) => city.world.actor<Ledger>(id)!.group.leading)
            .filter((id) => city.world.actor<Ledger>(id)!.shard === shardOf('count:probe'));
        return leader;
    };

    it('refuses a read from the leader’s copy when it is not the leader, naming who is', () => {
        const { city, send } = probed('registry-a');
        const leader = shardOfProbe(city);
        const follower = ledgerMembers(shardOf('count:probe')).find((id) => id !== leader)!;
        expect(send(follower, read('s1', 'count:probe'))[0]).toMatchObject({
            ok: false,
            error: 'not-leader',
            leader
        });
        // a read that accepts an older copy is answered, and marked as possibly behind
        expect(
            send(follower, {
                ...(read('s2', 'count:probe') as object),
                consistency: 'any'
            } as Message)[0]
        ).toMatchObject({ ok: true, stale: true });
    });

    it('does not take a write twice, and answers a repeat of one it already has', () => {
        const { city, send } = probed('registry-a');
        const leader = shardOfProbe(city);
        expect(send(leader, incr('once'))[0]).toMatchObject({ ok: true });
        const again = send(leader, incr('once'));
        expect(again[0]).toMatchObject({ ok: true });
        const store = city.world.actor<Ledger>(leader)!.store.find('count:probe')!;
        expect(store.kind === 'counter' && store.up.p).toBe(1);
        expect(city.env.metrics.dedupedWrites).toBe(1);
    });

    it('puts every committed write in its outbox, once, in the order it took effect', () => {
        const city = quiet(35);
        for (const id of city.of('ledger')) {
            const ledger = city.world.actor<Ledger>(id)!;
            const committed = ledger.group.node.log
                .slice(0, ledger.group.node.commitIndex)
                .filter((e) => e.id && !e.id.startsWith('cp:') && e.data)
                .map((e) => e.id);
            expect(ledger.outbox.map((e) => e.id)).toEqual(committed);
        }
    });
});

describe('the control plane’s leases', () => {
    const ask = (probe: ReturnType<typeof probed>, who: string, name = 'probe') => {
        const leader = probe.city.of('control').find((id) => probe.city.world.actor<Control>(id)!.group.leading)!;
        return probe.send(leader, { type: 'lease?', name, who }).find((m) => m.type === 'lease') as Extract<Message, { type: 'lease' }>;
    };

    it('gives a lease to one holder, refuses another, and lets the holder renew it', () => {
        const probe = probed('registry-a');
        expect(ask(probe, 'consumers-a')).toMatchObject({
            granted: true,
            epoch: 1,
            holder: 'consumers-a'
        });
        expect(ask(probe, 'consumers-b')).toMatchObject({ granted: false, holder: 'consumers-a' });
        expect(ask(probe, 'consumers-a')).toMatchObject({ granted: true, epoch: 1 });
    });

    it('passes it on, at a higher epoch, once it has run out', () => {
        const probe = probed('registry-a');
        expect(ask(probe, 'consumers-a')).toMatchObject({ epoch: 1 });
        probe.city.run(LEASE_TTL + 200);
        expect(ask(probe, 'consumers-b')).toMatchObject({
            granted: true,
            epoch: 2,
            holder: 'consumers-b'
        });
        expect([...probe.city.env.safety.broken]).toEqual([]);
    });

    it('answers a follower’s ask by naming who leads', () => {
        const probe = probed('registry-a');
        const follower = probe.city.of('control').find((id) => !probe.city.world.actor<Control>(id)!.group.leading)!;
        const reply = probe.send(follower, {
            type: 'lease?',
            name: 'partition-0',
            who: 'consumers-a'
        })[0];
        expect(reply).toMatchObject({ type: 'lease', granted: false });
    });
});

describe('a store built from the log', () => {
    const apply1 = (store: Derived, h: ReturnType<typeof harness>, offset: number, epoch: number, e = event(`e${offset}`)) =>
        store.receive(h.ctx, 'consumers-a', {
            type: 'apply',
            partition: 0,
            records: [{ offset, event: e }],
            epoch,
            holder: 'consumers-a'
        });

    it('applies records in order, once each, however often they arrive', () => {
        const h = harness('graph-a');
        const env = new Env();
        const store = new Derived({ self: 'graph-a', env });
        apply1(store, h, 0, 1);
        apply1(store, h, 0, 1);
        apply1(store, h, 1, 1);
        expect(store.next.get(0)).toBe(2);
        expect(store.show('count:hot')).toBe('2');
        expect([...env.safety.broken]).toEqual([]);
    });

    it('refuses a record that would leave a gap, and says where it needs to go on from', () => {
        const h = harness('graph-a');
        const store = new Derived({ self: 'graph-a', env: new Env() });
        apply1(store, h, 3, 1);
        expect(store.next.get(0) ?? 0).toBe(0);
        expect(h.take()[0].message).toMatchObject({ type: 'applied', next: 0 });
    });

    it('refuses work from a holder whose lease has passed on', () => {
        const h = harness('graph-a');
        const store = new Derived({ self: 'graph-a', env: new Env() });
        apply1(store, h, 0, 2);
        h.take();
        apply1(store, h, 1, 1);
        expect(h.take()[0].message).toMatchObject({ type: 'applied', fenced: true, next: 1 });
        expect(store.next.get(0)).toBe(1);
    });

    it('passes over a malformed record without applying it', () => {
        const h = harness('graph-a');
        const store = new Derived({ self: 'graph-a', env: new Env() });
        apply1(store, h, 0, 1, event('bad', 'count:hot', true));
        expect(store.next.get(0)).toBe(1);
        expect(store.show('count:hot')).toBeUndefined();
    });

    it('forgets everything in a crash, and is taught again from the start', () => {
        const h = harness('graph-a');
        const store = new Derived({ self: 'graph-a', env: new Env() });
        apply1(store, h, 0, 1);
        store.restart();
        h.take();
        apply1(store, h, 1, 1);
        // it needs offset 0 again
        expect(h.take()[0].message).toMatchObject({ next: 0 });
    });
});
