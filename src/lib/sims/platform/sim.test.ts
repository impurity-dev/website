import { describe, expect, it } from 'vitest';
import { Agent } from './agent';
import { Cluster, CONTROLS, MACHINES, NODES, seeded, STORES } from './cluster';
import { SCENARIOS, busiest, ScenarioRun } from './scenarios';
import { apply, cpuUsed, initialState, NODE_CPU, readyOf, type Command } from './state';

/** A cluster that has had time to start everything. */
const settled = (seed = 1) => {
	const cluster = new Cluster(seed);
	cluster.run(15_000);
	return cluster;
};
const seconds = (cluster: Cluster, n: number) => cluster.run(n * 1000);
const safe = (cluster: Cluster) => expect([...cluster.safety.broken]).toEqual([]);
/** Run until what is running is what was asked for, or give up. */
const converge = (cluster: Cluster, limit = 80) => {
	for (let i = 0; i < limit && !cluster.converged; i++) seconds(cluster, 1);
	return cluster.converged;
};
/** What happens to user traffic over the next `n` seconds. */
const during = (cluster: Cluster, n: number) => {
	const { served, failed } = cluster.counters;
	seconds(cluster, n);
	const ok = cluster.counters.served - served;
	return ok / Math.max(1, ok + cluster.counters.failed - failed);
};
/** Every replica's committed log is a prefix of the one true history. */
const replicasAgree = (cluster: Cluster) => {
	for (const node of cluster.raft.values()) {
		for (let i = 0; i < node.commitIndex; i++) {
			expect(node.log[i]).toEqual(cluster.safety.ledger[i]);
		}
	}
};
const run = (cluster: Cluster, id: string, extra = 40) => {
	const scenario = SCENARIOS.find((s) => s.id === id)!;
	const playing = new ScenarioRun(scenario, cluster);
	const length = scenario.steps.at(-1)!.at + extra * 1000;
	for (let t = 0; t < length; t += 100) {
		cluster.run(100);
		playing.tick();
	}
	return playing;
};

describe('the state machine', () => {
	const fresh = () => {
		const state = initialState(['m1']);
		const send = (c: Command) => apply(state, c);
		send({ at: 0, kind: 'beat', node: 'm1', instances: [] });
		send({ at: 0, kind: 'lease', lease: 'scheduler', who: 'a' });
		return { state, send };
	};
	const fence = { lease: 'scheduler' as const, who: 'a', epoch: 1 };
	const create = (name: string): Command => ({
		at: 1,
		kind: 'create',
		name,
		app: 'web',
		version: 'v1',
		fence
	});
	const bind = (name: string): Command => ({ at: 2, kind: 'bind', name, node: 'm1', fence });

	it('gives a lease to one holder until it lapses, with a new epoch each change of hands', () => {
		const { state, send } = fresh();
		expect(send({ at: 100, kind: 'lease', lease: 'scheduler', who: 'b' })).toBe('refused');
		expect(send({ at: 100, kind: 'lease', lease: 'scheduler', who: 'a' })).toBe('ok');
		expect(state.leases.scheduler.epoch).toBe(1);
		expect(send({ at: 9000, kind: 'lease', lease: 'scheduler', who: 'b' })).toBe('ok');
		expect(state.leases.scheduler.epoch).toBe(2);
	});

	it('fences out a holder that has been replaced', () => {
		const { send } = fresh();
		send({ at: 9000, kind: 'lease', lease: 'scheduler', who: 'b' });
		expect(send(create('web-1'))).toBe('fenced');
	});

	it('never promises a machine more than it has, or places anything twice', () => {
		const { state, send } = fresh();
		for (let i = 0; i < 6; i++) send(create(`web-${i}`));
		const results = Array.from({ length: 6 }, (_, i) => send(bind(`web-${i}`)));
		expect(results.filter((r) => r === 'ok')).toHaveLength(NODE_CPU / 2);
		expect(cpuUsed(state, 'm1')).toBe(NODE_CPU);
		expect(send(bind('web-0'))).toBe('conflict');
	});

	it('refuses a planned deletion that would break a budget, not a forced one', () => {
		const { state, send } = fresh();
		for (let i = 0; i < 4; i++) send(create(`web-${i}`));
		for (const instance of state.instances.values()) instance.ready = true;
		const remove = (name: string, planned: boolean) =>
			send({ at: 3, kind: 'delete', name, planned, fence });
		expect(remove('web-0', true)).toBe('ok');
		expect(remove('web-1', true)).toBe('refused');
		expect(remove('web-1', false)).toBe('ok');
		expect(readyOf(state, 'web')).toBe(2);
	});

	it('ignores a verdict on a machine that has been heard from since', () => {
		const { send } = fresh();
		send({ at: 500, kind: 'beat', node: 'm1', instances: [] });
		expect(send({ at: 600, kind: 'unready', node: 'm1', seenBeat: 0, fence })).toBe('conflict');
	});
});

describe('the node agent', () => {
	const wanted = (...names: string[]) =>
		names.map((name) => ({ name, app: 'web', version: 'v1' }));

	it('never lets older orders undo newer ones, as a lagging control plane would', () => {
		const agent = new Agent();
		agent.sync(0, 10, wanted('web-new'));
		agent.sync(100, 7, wanted('web-old'));
		expect([...agent.containers.keys()]).toEqual(['web-new']);
		agent.sync(200, 11, wanted());
		expect(agent.containers.size).toBe(0);
	});

	it('backs off longer each time something keeps crashing', () => {
		const agent = new Agent();
		agent.sync(0, 1, wanted('web-1'));
		const crashes: number[] = [];
		let restarts = 0;
		for (let now = 0; now < 40_000; now += 100) {
			agent.tick(now, () => true);
			const c = agent.containers.get('web-1')!;
			if (c.restarts > restarts) crashes.push(now);
			restarts = c.restarts;
		}
		const gaps = crashes.slice(1).map((at, i) => at - crashes[i]);
		expect(gaps.length).toBeGreaterThan(3);
		gaps.slice(1).forEach((gap, i) => expect(gap).toBeGreaterThanOrEqual(gaps[i]));
	});
});

describe('a healthy cluster', () => {
	it('elects, takes leases, and runs what is asked, spread over the machines', () => {
		const cluster = settled();
		expect(cluster.converged).toBe(true);
		expect(cluster.running).toBe(9);
		expect(cluster.holder('scheduler')).toBeDefined();
		expect(cluster.holder('controllers')).toBeDefined();
		const web = [...cluster.truth.instances.values()].filter((i) => i.app === 'web');
		expect(new Set(web.map((i) => i.node)).size).toBe(web.length);
		expect(during(cluster, 15)).toBeGreaterThan(0.99);
		safe(cluster);
		replicasAgree(cluster);
	});

	it('is the same run for the same seed', () => {
		const [a, b] = [settled(42), settled(42)];
		expect(a.counters).toEqual(b.counters);
		expect(a.events).toEqual(b.events);
	});
});

describe('self healing', () => {
	it('replaces what ran on a dead machine, elsewhere', () => {
		const cluster = settled();
		const dead = busiest(cluster);
		cluster.kill(dead);
		seconds(cluster, 30);
		expect(cluster.truth.machines.get(dead)!.ready).toBe(false);
		expect(converge(cluster)).toBe(true);
		expect([...cluster.truth.instances.values()].some((i) => i.node === dead)).toBe(false);
		safe(cluster);
	});

	it('keeps a partitioned machine running, replaces it anyway, then reins it in', () => {
		const cluster = settled();
		const lost = busiest(cluster);
		const before = cluster.agents.get(lost)!.containers.size;
		cluster.partition([lost]);
		seconds(cluster, 20);
		expect(cluster.agents.get(lost)!.containers.size).toBe(before);
		expect(cluster.running).toBeGreaterThanOrEqual(cluster.desired);
		cluster.heal();
		seconds(cluster, 6);
		expect(cluster.agents.get(lost)!.containers.size).toBe(0);
		safe(cluster);
	});

	it('restarts an instance that hangs', () => {
		const cluster = settled();
		const victim = [...cluster.truth.instances.keys()][0];
		expect(cluster.hang(victim)).toBe(true);
		seconds(cluster, 8);
		expect(cluster.counters.restarts).toBe(1);
		expect(converge(cluster)).toBe(true);
	});

	it('holds evictions when most of the fleet looks dead at once', () => {
		const cluster = settled();
		const names = [...cluster.truth.instances.keys()];
		cluster.partition(MACHINES.slice(0, 4));
		seconds(cluster, 25);
		for (const name of names) expect(cluster.truth.instances.has(name)).toBe(true);
		expect(cluster.events.some((e) => e.text.includes('holding all evictions'))).toBe(true);
		cluster.heal();
		expect(converge(cluster)).toBe(true);
	});
});

describe('the control plane failing', () => {
	it('leaves running apps serving when the store has no quorum, and changes nothing', () => {
		const cluster = settled();
		STORES.slice(0, 2).forEach((s) => cluster.kill(s));
		seconds(cluster, 3);
		const revision = cluster.safety.ledger.length;
		expect(during(cluster, 20)).toBeGreaterThan(0.99);
		expect(cluster.safety.ledger.length).toBe(revision);
		cluster.restart(STORES[0]);
		seconds(cluster, 8);
		expect(cluster.safety.ledger.length).toBeGreaterThan(revision);
		safe(cluster);
	});

	it('hands a lease to the standby, and the data plane never notices', () => {
		const cluster = settled();
		const holder = cluster.holder('controllers')!;
		const epoch = cluster.truth.leases.controllers.epoch;
		cluster.kill(holder);
		expect(during(cluster, 10)).toBeGreaterThan(0.99);
		expect(cluster.holder('controllers')).toBe(CONTROLS.find((c) => c !== holder));
		expect(cluster.truth.leases.controllers.epoch).toBe(epoch + 1);
		safe(cluster);
	});

	it('survives every store replica restarting: the state is on disk', () => {
		const cluster = settled();
		const before = cluster.safety.ledger.length;
		STORES.forEach((s) => cluster.kill(s));
		seconds(cluster, 4);
		STORES.forEach((s) => cluster.restart(s));
		seconds(cluster, 12);
		expect(cluster.safety.ledger.length).toBeGreaterThan(before);
		expect(converge(cluster)).toBe(true);
		safe(cluster);
		replicasAgree(cluster);
	});
});

describe('planned change', () => {
	it('stalls a release that crashes, without losing capacity, and rolls back', () => {
		const cluster = settled();
		cluster.broken.add('web/v2');
		cluster.request({ at: cluster.now, kind: 'deploy', app: 'web', version: 'v2' });
		let lowest = 99;
		for (let i = 0; i < 25; i++) {
			seconds(cluster, 1);
			lowest = Math.min(lowest, readyOf(cluster.truth, 'web'));
		}
		expect(lowest).toBeGreaterThanOrEqual(3);
		expect(cluster.events.some((e) => e.text.includes('stalled'))).toBe(true);
		cluster.request({ at: cluster.now, kind: 'deploy', app: 'web', version: 'v1' });
		expect(converge(cluster)).toBe(true);
		safe(cluster);
	});

	it('rolls a good release out completely without dropping below the budget', () => {
		const cluster = settled();
		cluster.request({ at: cluster.now, kind: 'deploy', app: 'web', version: 'v2' });
		let lowest = 99;
		for (let i = 0; i < 45; i++) {
			seconds(cluster, 1);
			lowest = Math.min(lowest, readyOf(cluster.truth, 'web'));
		}
		expect(lowest).toBeGreaterThanOrEqual(3);
		expect(cluster.converged).toBe(true);
		safe(cluster);
	});

	it('drains a machine without taking any app below its minimum', () => {
		const cluster = settled();
		const node = busiest(cluster);
		cluster.request({ at: cluster.now, kind: 'cordon', node, on: true, drain: true });
		let lowest = 99;
		for (let i = 0; i < 60; i++) {
			seconds(cluster, 1);
			lowest = Math.min(lowest, readyOf(cluster.truth, 'web'));
		}
		expect(cluster.agents.get(node)!.containers.size).toBe(0);
		expect(lowest).toBeGreaterThanOrEqual(3);
		expect(cluster.converged).toBe(true);
		safe(cluster);
	});

	it('scales out under load and back in once it has stayed low', () => {
		const cluster = settled();
		cluster.load.web = 70;
		seconds(cluster, 30);
		expect(cluster.truth.apps.get('web')!.replicas).toBe(10);
		expect(during(cluster, 8)).toBeGreaterThan(0.95);
		cluster.load.web = 20;
		seconds(cluster, 8);
		expect(cluster.truth.apps.get('web')!.replicas).toBe(10);
		seconds(cluster, 30);
		expect(cluster.truth.apps.get('web')!.replicas).toBe(4);
		safe(cluster);
	});

	it('leaves instances Pending rather than overfill a machine', () => {
		const cluster = settled();
		cluster.load.web = 200;
		cluster.load.api = 200;
		seconds(cluster, 30);
		expect(cluster.pending).toBeGreaterThan(0);
		for (const m of MACHINES) expect(cpuUsed(cluster.truth, m)).toBeLessThanOrEqual(NODE_CPU);
		safe(cluster);
	});
});

describe('every scenario', () => {
	it.each(SCENARIOS.map((s) => s.id))('%s stays safe and the cluster recovers', (id) => {
		const cluster = settled(3);
		expect(run(cluster, id).done).toBe(true);
		expect([...cluster.status.values()].every((s) => s.up && !s.cut && !s.slow)).toBe(true);
		expect(converge(cluster)).toBe(true);
		expect(during(cluster, 10)).toBeGreaterThan(0.97);
		safe(cluster);
		replicasAgree(cluster);
	});
});

describe('chaos', () => {
	// crashes, partitions, slowness, loss, releases and drains, thick and fast
	it.each(Array.from({ length: 14 }, (_, i) => i + 1))(
		'seed %i: no safety property breaks, and it converges afterwards',
		(seed) => {
			const cluster = settled(seed);
			const chance = seeded(seed * 977);
			const any = <T>(items: readonly T[]) => items[Math.floor(chance() * items.length)];
			const ids = NODES.filter((n) => n.id !== 'ingress').map((n) => n.id);
			for (let round = 0; round < 140; round++) {
				const roll = chance();
				if (roll < 0.22) cluster.kill(any(chance() < 0.4 ? STORES : ids));
				else if (roll < 0.46) cluster.restart(any(ids));
				else if (roll < 0.58) cluster.partition(ids.filter(() => chance() < 0.25));
				else if (roll < 0.68) cluster.heal();
				else if (roll < 0.74) cluster.setSlow(any(ids), chance() < 0.7);
				else if (roll < 0.79) {
					cluster.loss = chance() * 0.25;
					cluster.lag = 1 + chance() * 2;
				} else if (roll < 0.86) {
					cluster.request({
						at: cluster.now,
						kind: 'deploy',
						app: any(['web', 'api']),
						version: any(['v1', 'v2', 'v3'])
					});
				} else if (roll < 0.92) {
					const on = chance() < 0.5;
					cluster.request({
						at: cluster.now,
						kind: 'cordon',
						node: any(MACHINES),
						on,
						drain: on
					});
				} else cluster.load.web = 10 + chance() * 80;
				cluster.run(100 + chance() * 1500);
				safe(cluster);
			}
			cluster.repair();
			for (const m of MACHINES)
				cluster.request({
					at: cluster.now,
					kind: 'cordon',
					node: m,
					on: false,
					drain: false
				});
			seconds(cluster, 2);
			for (const m of MACHINES)
				cluster.request({
					at: cluster.now,
					kind: 'cordon',
					node: m,
					on: false,
					drain: false
				});
			expect(converge(cluster, 150)).toBe(true);
			safe(cluster);
			replicasAgree(cluster);
		},
		60_000
	);
});
