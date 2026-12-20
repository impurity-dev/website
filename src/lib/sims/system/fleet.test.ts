/**
 * The apps the city runs, and what keeps them as wanted: placing, rolling out, draining,
 * scaling and replacing. Ported from the résumé lab's own orchestrator, which this engine
 * replaced.
 */
import { describe, expect, it } from 'vitest';
import { City } from './city';
import type { Control } from './services/fleet/control';
import { seeded } from './random';
import { SCENARIOS, ScenarioRun, busiest } from './scenarios';
import { Containers, CONTAINER } from './services/fleet/containers';
import { Fleet, NODE_CPU, type AppName, type FleetEntry, type Worker } from './services/fleet/fleet';
import { Safety } from '#lib/sims/system/ops/safety';
import { idsOf } from './directory';
import { WORKERS } from './services/fleet/orchestrator';
import { MACHINES } from '#lib/sims/topology';
import { describeIntegration, integration } from '#lib/_test/integration';

const WORKER_IDS = MACHINES.filter((m) => WORKERS.includes(m.service)).map((m) => m.id);

/** A city that has had time to start everything. */
const settled = (seed = 1) => {
    const city = new City({ seed });
    city.run(20_000);
    return city;
};
const seconds = (city: City, n: number) => city.run(n * 1000);
const fleet = (city: City) => city.fleet!;
const safe = (city: City) => expect([...city.env.safety.broken]).toEqual([]);
/** Run until what is running is what was asked for, or give up. */
const converge = (city: City, limit = 80) => {
    for (let i = 0; i < limit && !fleet(city).converged; i++) seconds(city, 1);
    return fleet(city).converged;
};
/** What happens to user traffic over the next `n` seconds. */
const during = (city: City, n: number) => {
    const { served, failed } = city.serving;
    seconds(city, n);
    const ok = city.serving.served - served;
    return ok / Math.max(1, ok + city.serving.failed - failed);
};
const play = (city: City, id: string, extra = 40) => {
    const scenario = SCENARIOS.find((s) => s.id === id)!;
    const playing = new ScenarioRun({ scenario, world: city });
    const length = scenario.steps.at(-1)!.at + extra * 1000;
    for (let t = 0; t < length; t += 100) {
        city.run(100);
        playing.tick();
    }
    return playing;
};

describe('the apps’ state machine', () => {
    const nodes = new Map<string, Worker>([
        ['w1', { ready: true, cordoned: false, draining: false }],
        ['w2', { ready: false, cordoned: false, draining: false }],
        ['w3', { ready: true, cordoned: true, draining: false }]
    ]);
    const fresh = () => {
        const safety = new Safety();
        const state = new Fleet({ safety });
        const send = (data: FleetEntry) => state.apply(data, nodes);
        return { state, send, safety };
    };
    const create = (name: string, app: AppName = 'web'): FleetEntry => ({
        t: 'inst-new',
        name,
        app,
        version: 'v1'
    });

    it('never promises a machine more than it has, or places anything twice', () => {
        const { state, send } = fresh();
        for (let i = 0; i < 6; i++) send(create(`web-${i}`));
        for (let i = 0; i < 6; i++) send({ t: 'inst-bind', name: `web-${i}`, node: 'w1' });
        expect([...state.instances.values()].filter((i) => i.node === 'w1')).toHaveLength(NODE_CPU / 2);
        expect(state.cpuUsed('w1')).toBe(NODE_CPU);
        send({ t: 'inst-bind', name: 'web-0', node: 'w1' });
        expect(state.cpuUsed('w1')).toBe(NODE_CPU);
    });

    it('places nothing on a machine that is not ready or is cordoned', () => {
        const { state, send } = fresh();
        send(create('web-1'));
        send({ t: 'inst-bind', name: 'web-1', node: 'w2' });
        send({ t: 'inst-bind', name: 'web-1', node: 'w3' });
        expect(state.instances.find('web-1')!.node).toBeUndefined();
    });

    it('refuses a planned removal that would break a budget, not a forced one', () => {
        const { state, send } = fresh();
        for (let i = 0; i < 4; i++) send(create(`web-${i}`));
        for (const i of state.instances.values()) i.ready = true;
        send({ t: 'inst-drop', name: 'web-0', planned: true });
        send({ t: 'inst-drop', name: 'web-1', planned: true });
        expect(state.readyOf('web')).toBe(3);
        send({ t: 'inst-drop', name: 'web-1', planned: false });
        expect(state.readyOf('web')).toBe(2);
    });

    it('does not make an instance ready on a machine that is not', () => {
        const { state, send } = fresh();
        send(create('web-1'));
        send({ t: 'inst-bind', name: 'web-1', node: 'w1' });
        send({ t: 'inst-state', name: 'web-1', phase: 'Running', ready: true, restarts: 0 });
        expect(state.instances.find('web-1')!.ready).toBe(true);
        state.nodeReady('w1', false);
        expect(state.instances.find('web-1')!.ready).toBe(false);
    });

    it('only creates an instance of the version now wanted', () => {
        const { state, send } = fresh();
        send({ t: 'app-deploy', app: 'web', version: 'v2' });
        send(create('web-old'));
        expect(state.instances.has('web-old')).toBe(false);
        expect(state.apps.find('web')).toMatchObject({ version: 'v2', previous: 'v1' });
    });
});

describe('the node agent’s instances', () => {
    const wanted = (...names: string[]) => names.map((name) => ({ name, app: 'web' as const, version: 'v1' }));

    it('never lets older orders undo newer ones, as a lagging leader would', () => {
        const agent = new Containers();
        agent.sync(0, 10, wanted('web-new'));
        agent.sync(100, 7, wanted('web-old'));
        expect([...agent.running.names()]).toEqual(['web-new']);
        agent.sync(200, 11, wanted());
        expect(agent.running.size).toBe(0);
    });

    it('backs off longer each time something keeps crashing', () => {
        const agent = new Containers();
        agent.sync(0, 1, wanted('web-1'));
        const crashes: number[] = [];
        let restarts = 0;
        for (let now = 0; now < 40_000; now += 100) {
            agent.tick(now, () => true);
            const c = agent.running.find('web-1')!;
            if (c.restarts > restarts) crashes.push(now);
            restarts = c.restarts;
        }
        const gaps = crashes.slice(1).map((at, i) => at - crashes[i]);
        expect(gaps.length).toBeGreaterThan(3);
        gaps.slice(1).forEach((gap, i) => expect(gap).toBeGreaterThanOrEqual(gaps[i]));
        expect(Math.max(...gaps)).toBeLessThanOrEqual(CONTAINER.backoffCap + 2000);
    });
});

describe('a healthy city’s apps', () => {
    it('elects, places and runs what is asked, spread over the workers', () => {
        const city = settled();
        expect(fleet(city).converged).toBe(true);
        expect(fleet(city).readyCount).toBe(9);
        const web = fleet(city).of('web');
        expect(new Set(web.map((i) => i.node)).size).toBe(web.length);
        expect(during(city, 15)).toBeGreaterThan(0.99);
        safe(city);
    });

    it('is the same run for the same seed', () => {
        const [a, b] = [settled(42), settled(42)];
        expect(a.serving.served).toBe(b.serving.served);
        expect(a.world.events).toEqual(b.world.events);
    });

    it('every member of the control plane holds the same apps', () => {
        const city = settled();
        const held = idsOf('control').map((id) => JSON.stringify([...city.world.actor<Control>(id)!.orchestrator.fleet.instances]));
        expect(new Set(held).size).toBe(1);
    });
});

describe('self healing', () => {
    it('replaces what ran on a dead machine, elsewhere', () => {
        const city = settled();
        const dead = busiest(city);
        city.world.kill(dead);
        seconds(city, 30);
        expect(city.controlView()!.orchestrator.nodes.get(dead)!.ready).toBe(false);
        expect(converge(city)).toBe(true);
        expect([...fleet(city).instances.values()].some((i) => i.node === dead)).toBe(false);
        safe(city);
    });

    it('keeps a cut-off machine running, replaces it anyway, then reins it in', () => {
        const city = settled();
        const lost = busiest(city);
        const before = city.containersOn(lost)!.running.size;
        city.world.network.island([lost]);
        seconds(city, 20);
        expect(city.containersOn(lost)!.running.size).toBe(before);
        expect(fleet(city).readyCount).toBeGreaterThanOrEqual(9);
        city.world.heal();
        seconds(city, 6);
        expect(city.containersOn(lost)!.running.size).toBe(0);
        safe(city);
    });

    it('restarts an instance that hangs', () => {
        const city = settled();
        const victim = [...fleet(city).instances.names()][0];
        expect(city.hang(victim)).toBe(true);
        seconds(city, 8);
        expect(city.env.metrics.restarts).toBe(1);
        expect(converge(city)).toBe(true);
    });

    it('holds evictions when most of the workers look dead at once', () => {
        const city = settled();
        const names = [...fleet(city).instances.names()];
        city.world.network.island(WORKER_IDS.slice(0, 4));
        seconds(city, 25);
        for (const name of names) expect(fleet(city).instances.has(name)).toBe(true);
        expect(city.world.events.some((e) => e.text.includes('holding all evictions'))).toBe(true);
        city.world.heal();
        expect(converge(city)).toBe(true);
    });
});

describe('the control plane failing', () => {
    it('leaves running apps serving when it has no quorum, and changes nothing', () => {
        const city = settled();
        idsOf('control').slice(0, 2).forEach(city.world.kill);
        seconds(city, 3);
        const revision = city.env.safety.ledger('control').length;
        expect(during(city, 20)).toBeGreaterThan(0.99);
        expect(city.env.safety.ledger('control').length).toBe(revision);
        city.world.restart(idsOf('control')[0]);
        seconds(city, 8);
        expect(city.env.safety.ledger('control').length).toBeGreaterThan(revision);
        safe(city);
    });

    it('hands the loops to a new leader, and the data plane never notices', () => {
        const city = settled();
        const leader = city.controlLeader()!.self;
        city.world.kill(leader);
        expect(during(city, 10)).toBeGreaterThan(0.99);
        expect(city.controlLeader()?.self).not.toBe(leader);
        safe(city);
    });

    it('survives every control machine restarting: the state is on disk', () => {
        const city = settled();
        const before = city.env.safety.ledger('control').length;
        idsOf('control').forEach(city.world.kill);
        seconds(city, 4);
        idsOf('control').forEach(city.world.restart);
        seconds(city, 14);
        expect(city.env.safety.ledger('control').length).toBeGreaterThan(before);
        expect(converge(city)).toBe(true);
        safe(city);
    });
});

describe('planned change', () => {
    it('stalls a release that crashes, without losing capacity, and rolls back', () => {
        const city = settled();
        city.env.broken.add('web/v2');
        city.release('web', 'v2');
        let lowest = 99;
        for (let i = 0; i < 25; i++) {
            seconds(city, 1);
            lowest = Math.min(lowest, fleet(city).readyOf('web'));
        }
        expect(lowest).toBeGreaterThanOrEqual(3);
        expect(city.world.events.some((e) => e.text.includes('stalled'))).toBe(true);
        city.release('web', 'v1');
        expect(converge(city)).toBe(true);
        safe(city);
    });

    it('rolls a good release out completely without dropping below the budget', () => {
        const city = settled();
        city.release('web', 'v2');
        let lowest = 99;
        for (let i = 0; i < 45; i++) {
            seconds(city, 1);
            lowest = Math.min(lowest, fleet(city).readyOf('web'));
        }
        expect(lowest).toBeGreaterThanOrEqual(3);
        expect(fleet(city).converged).toBe(true);
        expect(
            fleet(city)
                .of('web')
                .every((i) => i.version === 'v2')
        ).toBe(true);
        safe(city);
    });

    it('drains a machine without taking any app below its minimum', () => {
        const city = settled();
        const node = busiest(city);
        expect(city.drain(node)).toMatchObject({ ok: true });
        let lowest = 99;
        for (let i = 0; i < 60; i++) {
            seconds(city, 1);
            lowest = Math.min(lowest, fleet(city).readyOf('web'));
        }
        expect(city.containersOn(node)!.running.size).toBe(0);
        expect(lowest).toBeGreaterThanOrEqual(3);
        expect(converge(city)).toBe(true);
        safe(city);
    });

    it('scales out under load and back in once it has stayed low', () => {
        const city = settled();
        city.env.load.set('web', 70);
        seconds(city, 30);
        expect(fleet(city).apps.find('web')!.replicas).toBe(10);
        expect(during(city, 8)).toBeGreaterThan(0.95);
        city.env.load.set('web', 20);
        seconds(city, 8);
        expect(fleet(city).apps.find('web')!.replicas).toBe(10);
        seconds(city, 30);
        expect(fleet(city).apps.find('web')!.replicas).toBe(4);
        safe(city);
    });

    it('leaves instances Pending rather than overfill a machine', () => {
        const city = settled();
        // two workers lost: the rest cannot hold what the autoscaler asks for
        city.world.kill(WORKER_IDS[0]);
        city.world.kill(WORKER_IDS[1]);
        city.env.load.set('web', 200);
        city.env.load.set('api', 200);
        seconds(city, 30);
        expect(fleet(city).pending).toBeGreaterThan(0);
        for (const id of WORKER_IDS) expect(fleet(city).cpuUsed(id)).toBeLessThanOrEqual(NODE_CPU);
        safe(city);
    });

    it('refuses to cordon the last worker left open', () => {
        const city = settled();
        const [last, ...others] = [...WORKER_IDS].reverse();
        for (const id of others) expect(city.cordon(id)).toMatchObject({ ok: true });
        seconds(city, 3);
        expect(city.cordon(last)).toMatchObject({ ok: false });
    });
});

describeIntegration('every scenario for the apps', () => {
    for (const { id } of SCENARIOS.filter((s) => s.lab === 'platform'))
        integration(`${id} stays safe and the apps recover`, () => {
            const city = settled(3);
            expect(play(city, id).done).toBe(true);
            expect(city.world.network.faulty).toBe(false);
            expect(converge(city)).toBe(true);
            expect(during(city, 10)).toBeGreaterThan(0.97);
            safe(city);
        });
});

describeIntegration('chaos', () => {
    // crashes, cuts, slowness, loss, releases and drains, thick and fast
    for (const seed of Array.from({ length: 8 }, (_, i) => i + 1))
        integration(`seed ${seed}: no promise breaks, and the apps converge afterwards`, () => {
            const city = settled(seed);
            const chance = seeded(seed * 977);
            const any = <T>(items: readonly T[]) => items[Math.floor(chance() * items.length)];
            const all = city.world.machines;
            for (let round = 0; round < 90; round++) {
                const roll = chance();
                if (roll < 0.22) city.world.kill(any(chance() < 0.4 ? idsOf('control') : all));
                else if (roll < 0.46) city.world.restart(any(all));
                else if (roll < 0.58) city.world.network.island(all.filter(() => chance() < 0.2));
                else if (roll < 0.68) city.world.heal();
                else if (roll < 0.74) city.world.slow(any(all), chance() < 0.7);
                else if (roll < 0.79) {
                    city.world.network.loss = chance() * 0.2;
                    city.world.network.stretch = 1 + chance() * 2;
                } else if (roll < 0.86) city.release(any(['web', 'api']), any(['v1', 'v2', 'v3']));
                else if (roll < 0.92) {
                    if (chance() < 0.5) city.drain(any(WORKER_IDS));
                    else city.cordon(any(WORKER_IDS), false);
                } else city.env.load.set('web', 10 + chance() * 80);
                city.run(100 + chance() * 1500);
                safe(city);
            }
            city.world.repair();
            city.env.load.set('web', 24);
            for (let i = 0; i < 3; i++) {
                for (const id of WORKER_IDS) city.cordon(id, false);
                seconds(city, 1);
            }
            expect(converge(city, 150)).toBe(true);
            safe(city);
        });
});
