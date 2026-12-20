import { describe, expect, it } from 'vitest';
import { City } from './city';
import type { Message } from './messages';
import { Agent } from './services/fleet/agent';
import { Control } from './services/fleet/control';
import { ORCH } from './services/fleet/orchestrator';
import { describeIntegration, integration } from '#lib/_test/integration';

const view = (city: City) => city.controlView()!.orchestrator;
const brokenOf = (city: City) => [...city.env.safety.broken].map(([k, v]) => `${k}: ${v}`);

describe('node agents and the node lifecycle controller', () => {
    integration('keep every machine Ready in a healthy city, and raise no alert', () => {
        const city = new City({ seed: 3 });
        city.run(60_000);
        expect([...view(city).nodes].filter(([, n]) => !n.ready || n.cordoned)).toEqual([]);
        expect(city.alerts).toEqual([]);
        expect(brokenOf(city)).toEqual([]);
    });

    it('mark a silent machine NotReady after the grace, and Ready when it speaks again', () => {
        const city = new City({ seed: 3 });
        city.run(20_000);
        city.world.kill('graph-b');
        city.run(ORCH.grace - 2000);
        expect(view(city).nodes.get('graph-b')!.ready).toBe(true);
        city.run(4000);
        expect(view(city).nodes.get('graph-b')!.ready).toBe(false);
        // only the dead one
        expect([...view(city).nodes].filter(([, n]) => !n.ready).map(([id]) => id)).toEqual(['graph-b']);
        city.world.restart('graph-b');
        city.run(3000);
        expect(view(city).nodes.get('graph-b')!.ready).toBe(true);
    });

    it('hold judgement when the leader is the one cut off: it marks no one NotReady in a storm', () => {
        const city = new City({ seed: 4 });
        city.run(20_000);
        const leader = city.controlLeader()!;
        city.world.isolate(city.world.of('control').includes(leader.self) ? zoneOfMachine(leader.self) : 'a');
        city.run(30_000);
        // whoever leads, no committed view of the world has most of the fleet down
        const down = [...view(city).nodes].filter(([, n]) => !n.ready).length;
        expect(down).toBeLessThan(city.world.machines.length / 2);
        expect(brokenOf(city)).toEqual([]);
    });
});

const zoneOfMachine = (id: string) => id.slice(-1) as 'a' | 'b' | 'c';

describe('the scheduler and the job controller', () => {
    integration('make a job every period, place each on a worker, and see each done once', () => {
        const city = new City({ seed: 3 });
        city.run(85_000);
        const jobs = [...view(city).jobs.values()];
        expect(jobs.length).toBeGreaterThanOrEqual(3);
        expect(jobs.slice(0, -1).every((j) => j.done)).toBe(true);
        const workers = jobs.map((j) => j.node);
        expect(workers.every((w) => w && /^(consumers|batch)-/.test(w))).toBe(true);
        // they take turns rather than always landing on one machine
        expect(new Set(workers).size).toBeGreaterThan(1);
        expect(view(city).completed).toBeGreaterThanOrEqual(jobs.length - 1);
        expect(brokenOf(city)).toEqual([]);
    });

    it('place a job again, under a new epoch, when its machine is lost, and finish it', () => {
        const city = new City({ seed: 6 });
        let job = '';
        while (!job) {
            city.run(100);
            job = [...view(city).jobs.values()].find((j) => j.node)?.name ?? '';
        }
        const first = { ...view(city).jobs.find(job)! };
        city.world.kill(first.node!);
        city.run(20_000);
        const after = view(city).jobs.find(job)!;
        expect(after.epoch).toBeGreaterThan(first.epoch);
        expect(after.node).not.toBe(first.node);
        expect(after.done).toBe(true);
        expect(brokenOf(city)).toEqual([]);
    });

    it('fence a machine that was cut off and finishes a job that has been placed elsewhere', () => {
        const city = new City({ seed: 6 });
        let job = '';
        while (!job) {
            city.run(100);
            job = [...view(city).jobs.values()].find((j) => j.node)?.name ?? '';
        }
        const first = { ...view(city).jobs.find(job)! };
        // it has the orders and is at work before it is cut off
        while (!city.world.agent<Agent>(first.node!)!.running.has(job)) city.run(50);
        // cut off, not dead: it goes on with the job it was given
        city.world.isolate(zoneOfMachine(first.node!));
        while (view(city).jobs.find(job)!.epoch === first.epoch) city.run(100);
        expect(city.world.agent<Agent>(first.node!)!.running.has(job)).toBe(true);
        const now = { ...view(city).jobs.find(job)! };
        expect(now.node).not.toBe(first.node);
        city.world.heal();
        // its word that it finished arrives late, under the epoch it was given
        city.world.network.send(city.now, first.node!, city.controlLeader()!.self, {
            type: 'job-done',
            name: job,
            epoch: first.epoch,
            node: first.node!
        });
        city.run(60);
        expect(view(city).jobs.find(job)!.done).toBe(false);
        const counted = () => city.of('control').reduce((n, id) => n + city.world.actor<Control>(id)!.orchestrator.fenced, 0);
        expect(counted()).toBeGreaterThan(0);
        // the machine it was placed on is the one that finishes it
        city.run(10_000);
        const done = view(city).jobs.find(job)!;
        expect(done).toMatchObject({ done: true, epoch: now.epoch, node: now.node });
        expect(brokenOf(city)).toEqual([]);
    });

    it('never place a job on a machine that is not Ready', () => {
        const city = new City({ seed: 6 });
        city.run(25_000);
        city.world.kill('batch-c');
        city.run(25_000);
        const job = view(city).jobs.find('compact/2')!;
        expect(job.node).toBeDefined();
        expect(job.node).not.toBe('batch-c');
        expect(job.done).toBe(true);
    });

    it('wait to hear from the fleet after taking over, so a dead machine is not given a job', () => {
        const city = new City({ seed: 6 });
        city.run(39_500);
        city.world.kill('batch-c');
        city.world.kill(city.controlLeader()!.self);
        let node: string | undefined;
        for (let t = 0; t < 40_000 && !node; t += 100) {
            city.run(100);
            node = view(city).jobs.find('compact/2')?.node;
        }
        expect(node).toBeDefined();
        expect(city.world.isUp(node!)).toBe(true);
    });

    it('go on after the control plane loses its leader, placing nothing twice', () => {
        const city = new City({ seed: 7 });
        city.run(30_000);
        const leader = city.controlLeader()!;
        city.world.kill(leader.self);
        city.run(60_000);
        expect(city.controlLeader()?.self).not.toBe(leader.self);
        const jobs = [...view(city).jobs.values()];
        expect(jobs.length).toBeGreaterThanOrEqual(3);
        expect(jobs.slice(0, -1).every((j) => j.done)).toBe(true);
        expect([...view(city).nodes].filter(([id, n]) => !n.ready && id !== leader.self)).toEqual([]);
        expect(brokenOf(city)).toEqual([]);
    });
});

describe('cordoning', () => {
    it('takes a stateless machine out of service with almost nothing failing, and puts it back', () => {
        const city = new City({ seed: 3 });
        city.run(15_000);
        expect(city.cordon('platform-a')).toMatchObject({ ok: true });
        city.run(5000);
        expect(city.isCordoned('platform-a')).toBe(true);
        const before = city.env.metrics.served;
        city.run(15_000);
        expect(city.env.metrics.served).toBeGreaterThan(before + 100);
        expect(city.env.metrics.failed / Math.max(1, city.env.metrics.served)).toBeLessThan(0.02);
        expect(city.cordon('platform-a', false)).toMatchObject({ ok: true });
        city.run(5000);
        expect(city.isCordoned('platform-a')).toBe(false);
        expect(brokenOf(city)).toEqual([]);
    });

    it('makes a cordoned machine turn work away, so its callers try elsewhere', () => {
        const city = new City({ seed: 3 });
        city.run(15_000);
        city.cordon('platform-a');
        city.run(4000);
        const heard: Message[] = [];
        city.world.install('registry-a', {
            receive: (_c, _f, m) => void (m.type !== 'orders' && heard.push(m))
        });
        city.world.network.send(city.now, 'registry-a', 'platform-a', {
            type: 'req',
            id: 'probe',
            op: { kind: 'read', key: 'count:a' },
            priority: 'normal',
            deadline: city.now + 5000,
            client: 'probe'
        });
        city.run(300);
        expect(heard.find((m) => m.type === 'res' && m.id === 'probe')).toMatchObject({
            ok: false,
            error: 'unavailable'
        });
    });

    it('is refused for a machine that holds state, and for the last instance serving', () => {
        const city = new City({ seed: 3 });
        city.run(15_000);
        expect(city.cordon('ledger-0a')).toMatchObject({ ok: false });
        expect(city.cordon('control-a')).toMatchObject({ ok: false });
        expect(city.cordon('nothing-here')).toMatchObject({ ok: false });
        expect(city.cordon('registry-a')).toMatchObject({ ok: true });
        city.run(3000);
        expect(city.cordon('registry-b')).toMatchObject({ ok: true });
        city.run(3000);
        expect(city.cordon('registry-c')).toMatchObject({ ok: false });
    });

    it('keeps clients away from a cordoned edge machine', () => {
        const city = new City({ seed: 3 });
        city.run(15_000);
        city.cordon('ingress-a');
        city.run(3000);
        const control = city.world.actor<Control>('control-a')!;
        expect(control.orchestrator.nodes.get('ingress-a')!.cordoned).toBe(true);
        expect(city.isCordoned('ingress-a')).toBe(true);
    });
});

describeIntegration('the orchestrator under random faults', () => {
    integration('never breaks a promise, and never places a job on a machine it knows is not ready', () => {
        for (let seed = 1; seed <= 6; seed++) {
            const city = new City({ seed: seed * 17 });
            city.workload.rate = 8;
            let r = seed * 101;
            const next = () => (r = (r * 48271) % 2147483647) / 2147483647;
            const machines = city.world.machines;
            for (let t = 6_000; t < 60_000; t += 4_000)
                city.world.at(t, () => {
                    const x = next();
                    const m = machines[Math.floor(next() * machines.length)];
                    if (x < 0.35) city.world.kill(m);
                    else if (x < 0.55) city.world.restart(m);
                    else if (x < 0.7) city.world.isolate(['a', 'b', 'c'][Math.floor(next() * 3)] as 'a');
                    else if (x < 0.85) city.world.heal();
                    else city.cordon(machines[Math.floor(next() * machines.length)], next() < 0.7);
                });
            city.run(60_000);
            city.workload.rate = 0;
            city.world.repair();
            city.run(60_000);
            expect(brokenOf(city), `seed ${seed}`).toEqual([]);
            // after repair everything is Ready again, and every job but the newest is finished
            const orch = view(city);
            expect(
                [...orch.nodes].filter(([, n]) => !n.ready).map(([id]) => id),
                `seed ${seed}`
            ).toEqual([]);
            const jobs = [...orch.jobs.values()];
            expect(
                jobs
                    .slice(0, -1)
                    .filter((j) => !j.done)
                    .map((j) => j.name),
                `seed ${seed}`
            ).toEqual([]);
        }
    });
});
