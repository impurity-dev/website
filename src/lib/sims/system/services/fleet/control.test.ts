import { describe, expect, it } from 'vitest';
import { stubContext } from '#lib/_test/sim';
import { City } from '#lib/sims/system/city';
import { idsOf } from '#lib/sims/system/directory';
import { SHARDS, SLOTS } from '#lib/sims/system/consensus/partition';
import { Control, LEASE_TTL } from './control';

const settled = () => {
    const city = new City({ seed: 1 });
    city.run(12_000);
    return city;
};
const leader = (city: City) => city.controlLeader()!;
const ask = (city: City, name: string, who: string) => {
    const lead = leader(city);
    lead.receive(city.world.contextOf(lead.self), 'log-a', { type: 'lease?', name, who });
    city.run(300);
    return lead.leases.find(name);
};

describe('Control', () => {
    it('has a leader of its group once settled, and the others follow', () => {
        const city = settled();
        const members = idsOf('control').map((id) => city.world.actor<Control>(id)!);

        expect(members.filter((c) => c.group.leading)).toHaveLength(1);
    });

    it('grants a lease to the first asker, with an epoch', () => {
        const city = settled();

        expect(ask(city, 'graph-0', 'pump-a')).toMatchObject({ holder: 'pump-a', epoch: 1 });
    });

    it('keeps a lease from another while it is held, and renews it for the holder at the same epoch', () => {
        const city = settled();
        ask(city, 'graph-0', 'pump-a');
        expect(ask(city, 'graph-0', 'pump-b')?.holder).toBe('pump-a');
        const renewed = ask(city, 'graph-0', 'pump-a')!;

        expect(renewed.epoch).toBe(1);
    });

    it('gives a lapsed lease to another at the next epoch, so the old holder is fenced', () => {
        const city = settled();
        ask(city, 'graph-0', 'pump-a');
        city.run(LEASE_TTL + 500);
        const taken = ask(city, 'graph-0', 'pump-b')!;

        expect(taken).toMatchObject({ holder: 'pump-b', epoch: 2 });
        expect(city.env.safety.broken.has('one-holder')).toBe(false);
    });

    it('sends a member that does not lead a refusal naming the leader', () => {
        const city = settled();
        const follower = idsOf('control')
            .map((id) => city.world.actor<Control>(id)!)
            .find((c) => !c.group.leading)!;
        const probe = stubContext(follower.self, city.now);
        follower.receive(probe.ctx, 'pump-a', { type: 'lease?', name: 'graph-0', who: 'pump-a' });

        expect(probe.sent[0].message).toMatchObject({ type: 'lease', granted: false, leader: leader(city).self });
    });

    it('answers a beat with orders when it leads, from its own record of the machine', () => {
        const city = settled();
        const lead = leader(city);
        const probe = stubContext(lead.self, city.now);
        lead.receive(probe.ctx, 'worker-a-1', { type: 'beat', node: 'worker-a-1' });

        expect(probe.sent[0]).toMatchObject({ to: 'worker-a-1', message: { type: 'orders', leader: lead.self } });
    });

    it('refuses an operator’s request when it has no leader', () => {
        const city = settled();
        const follower = idsOf('control')
            .map((id) => city.world.actor<Control>(id)!)
            .find((c) => !c.group.leading)!;
        const probe = stubContext(follower.self, city.now);

        expect(follower.scale(probe.ctx, 'web', 3)).toEqual({ ok: false, said: 'the control plane has no leader' });
        expect(follower.cordon(probe.ctx, 'gateway-a', true).ok).toBe(false);
    });
});

describe('Control, asked by an operator', () => {
    it('cordons a stateless machine and puts it back, refusing what holds state', () => {
        const city = settled();

        expect(city.cordon('gateway-a', true).ok).toBe(true);
        city.run(2000);
        expect(city.isCordoned('gateway-a')).toBe(true);
        expect(city.cordon('ledger-a-0', true).ok).toBe(false);
        expect(city.cordon('gateway-a', false).ok).toBe(true);
    });

    it('rolls an app out to another version, and says it is already there when it is', () => {
        const city = settled();

        expect(city.release('web', 'v2')).toEqual({ ok: true, said: 'rolling out web v2' });
        city.run(1500);
        expect(city.release('web', 'v2')).toEqual({ ok: false, said: 'web is already at v2' });
    });

    it('scales an app, to no more than sixteen', () => {
        const city = settled();

        expect(city.scale('api', 99).said).toBe('api is being scaled to 16');
        expect(city.scale('api', -4).said).toBe('api is being scaled to 0');
    });

    it('moves a slot only to a shard that exists, from where it is, one at a time', () => {
        const city = settled();
        const owners = leader(city).slots.owners;
        const owner = owners[0];

        expect(city.moveSlot(SLOTS, 1).ok).toBe(false);
        expect(city.moveSlot(0, SHARDS).ok).toBe(false);
        expect(city.moveSlot(0, owner).said).toContain('already on shard');
        expect(city.moveSlot(0, (owner + 1) % SHARDS).ok).toBe(true);
        city.run(1000);
        expect(city.moveSlot(1, (owners[1] + 1) % SHARDS)).toMatchObject({ ok: false });
    });

    it('spreads the slots evenly when asked, once they are not', () => {
        const city = settled();
        city.moveSlot(0, 1);
        city.run(15_000);

        expect(city.evenOut().ok).toBe(true);
    });
});
