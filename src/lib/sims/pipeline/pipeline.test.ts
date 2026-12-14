import { describe, expect, it } from 'vitest';
import { Clock, compareStamps, divergence, GraphReplica } from './graph';
import { REGIONS, SLOTS, type Operation, type OpsEvent, type Stamp } from './model';
import { SCENARIOS, ScenarioRun, busiestBroker } from './scenarios';
import { PipelineSession } from './session';
import {
	brokersOf,
	consumersOf,
	graphOf,
	NODES,
	partitionOf,
	Pipeline,
	seeded,
	TUNING
} from './system';
import { Safety } from './safety';

const ON = { idempotency: true, ordering: true };

const settled = (seed = 1) => {
	const pipeline = new Pipeline(seed);
	pipeline.run(10_000);
	return pipeline;
};
const seconds = (pipeline: Pipeline, n: number) => pipeline.run(n * 1000);
const safe = (pipeline: Pipeline) => expect([...pipeline.safety.broken]).toEqual([]);
/** Stop new events and run until nothing is on its way anywhere. */
const drain = (pipeline: Pipeline, limit = 120) => {
	pipeline.quiet = true;
	for (let i = 0; i < limit && !pipeline.drained; i++) seconds(pipeline, 1);
	seconds(pipeline, 1);
	return pipeline.drained;
};
/** Within each partition, every in-sync replica agrees on all that is committed. */
const replicasAgree = (pipeline: Pipeline, everSafe = true) => {
	for (const region of REGIONS) {
		for (const slot of SLOTS) {
			const { leader, inSync } = pipeline.partitions[region].get(slot)!;
			const lead = pipeline.brokers.get(leader!)!.get(slot)!;
			const committed = lead.log.slice(0, lead.highWatermark).map((r) => r.event.id);
			// resends are recognised: nothing is in a log twice
			if (everSafe) expect(new Set(committed).size).toBe(committed.length);
			for (const id of inSync) {
				const log = pipeline.brokers.get(id)!.get(slot)!.log;
				expect(log.slice(0, committed.length).map((r) => r.event.id)).toEqual(committed);
			}
		}
	}
};
const correct = (pipeline: Pipeline, everSafe = true) => {
	expect(drain(pipeline)).toBe(true);
	safe(pipeline);
	expect(pipeline.diverged).toEqual([]);
	replicasAgree(pipeline, everSafe);
};

const event = (id: string, stamp: Partial<Stamp>, op: Operation): OpsEvent => ({
	id,
	producer: 'p',
	origin: 'east',
	entity: 'payments-db',
	op,
	stamp: { wall: 1, logical: 0, node: 'p', ...stamp },
	born: 0,
	poison: false
});

describe('the graph replicas', () => {
	const events = [
		event('a', { wall: 1 }, { kind: 'status', value: 'down' }),
		event('b', { wall: 2 }, { kind: 'status', value: 'healthy' }),
		event('c', { wall: 2, node: 'q' }, { kind: 'status', value: 'degraded' }),
		event('d', { wall: 3 }, { kind: 'alert' }),
		event('e', { wall: 4 }, { kind: 'depends', on: 'cache', present: true }),
		event('f', { wall: 5 }, { kind: 'depends', on: 'cache', present: false })
	];

	it('reach the same graph from any order, with any number of repeats', () => {
		const chance = seeded(4);
		const reference = new GraphReplica();
		events.forEach((e) => reference.apply(e, ON));
		for (let trial = 0; trial < 200; trial++) {
			const replica = new GraphReplica();
			const delivery = [...events, ...events].sort(() => chance() - 0.5);
			delivery.forEach((e) => replica.apply(e, ON));
			expect(divergence(reference, replica)).toEqual([]);
		}
		expect(reference.status('payments-db')).toBe('degraded');
		expect(reference.alerts.get('payments-db')).toBe(1);
	});

	it('count an alert twice only with idempotency off', () => {
		const replica = new GraphReplica();
		replica.apply(events[3], { ...ON, idempotency: false });
		replica.apply(events[3], { ...ON, idempotency: false });
		expect(replica.alerts.get('payments-db')).toBe(2);
	});

	it('say what a failure would reach, through every level of dependency', () => {
		expect(new GraphReplica().blastRadius('payments-db')).toEqual([
			'checkout-api',
			'gateway',
			'payments-api'
		]);
	});

	it('keep hybrid clocks ahead of everything seen, even if the wall clock lags', () => {
		const clock = new Clock('a');
		const first = clock.tick(100);
		clock.observe({ wall: 500, logical: 3, node: 'b' });
		const next = clock.tick(101);
		expect(compareStamps(next, first)).toBeGreaterThan(0);
		expect(compareStamps(next, { wall: 500, logical: 3, node: 'b' })).toBeGreaterThan(0);
	});
});

describe('a healthy pipeline', () => {
	it('delivers every event to both regions, in time, exactly once in effect', () => {
		const pipeline = settled();
		seconds(pipeline, 10);
		expect(pipeline.metrics.sli).toBe(1);
		expect(pipeline.metrics.local.p99).toBeLessThan(TUNING.slo);
		expect(pipeline.metrics.remote.p50).toBeGreaterThan(pipeline.metrics.local.p50);
		correct(pipeline);
		for (const region of REGIONS)
			expect(pipeline.graphs[region].size).toBe(pipeline.counters.produced);
		expect(pipeline.incidents).toEqual([]);
	});

	it('raises no false alarms however long it runs', { tags: ['integration'] }, () => {
		for (const seed of [2, 3, 11]) {
			const pipeline = new Pipeline(seed);
			// whatever opens while the pipeline is still filling is not what is tested here
			seconds(pipeline, 12);
			pipeline.incidents.length = 0;
			for (let t = 0; t < 40 * 60; t += 10) seconds(pipeline, 10);
			expect(pipeline.incidents, `seed ${seed}`).toEqual([]);
			safe(pipeline);
		}
	});

	it(
		'says its consumers are saturated only when they really are behind',
		{ tags: ['integration'] },
		() => {
			const pipeline = settled(3);
			pipeline.rate = 6;
			for (let i = 0; i < 600; i++) {
				seconds(pipeline, 1);
				expect(pipeline.saturated, `rate 6, ${i}s`).toBe(false);
			}
			pipeline.rate = 8;
			seconds(pipeline, 40);
			expect(pipeline.saturated).toBe(true);
			expect(pipeline.symptoms()).toContain('consumers saturated');
			pipeline.rate = 5;
			seconds(pipeline, 120);
			expect(pipeline.saturated).toBe(false);
		}
	);

	it('does raise the alarm when sent more than its consumers can take', () => {
		const pipeline = settled(3);
		pipeline.rate = 12;
		seconds(pipeline, 60);
		const early = pipeline.lag('east');
		seconds(pipeline, 60);
		expect(pipeline.lag('east')).toBeGreaterThan(early);
		expect(pipeline.incidents.at(-1)?.end).toBeUndefined();
		expect(pipeline.incidents.at(-1)?.causes).toContain('latency SLO breached');
		safe(pipeline);
	});

	it('keeps each entity in one partition, and is the same run for the same seed', () => {
		expect(partitionOf('cache')).toBe(partitionOf('cache'));
		const [a, b] = [settled(9), settled(9)];
		expect(a.counters).toEqual(b.counters);
		expect(a.events).toEqual(b.events);
	});
});

describe('the replicated log', () => {
	it('elects only an in-sync replica, and loses nothing acknowledged', () => {
		const pipeline = settled();
		const lost = busiestBroker(pipeline);
		pipeline.kill(lost);
		seconds(pipeline, 5);
		for (const partition of pipeline.partitions.east.values()) {
			expect(partition.leader).toBeDefined();
			expect(partition.leader).not.toBe(lost);
			expect(partition.inSync.has(lost)).toBe(false);
		}
		pipeline.restart(lost);
		seconds(pipeline, 5);
		expect(pipeline.underReplicated).toBe(0);
		correct(pipeline);
	});

	it(
		'never goes offline for the loss of any one broker, whenever it happens',
		{ tags: ['integration'] },
		() => {
			for (let seed = 1; seed <= 12; seed++) {
				for (const lost of [...brokersOf('east'), ...brokersOf('west')]) {
					const pipeline = new Pipeline(seed);
					pipeline.run(3000 + seed * 137);
					pipeline.kill(lost);
					for (let t = 0; t < 4000; t += 100) {
						pipeline.run(100);
						expect(pipeline.offline, `seed ${seed}, ${lost}, +${t}ms`).toBe(0);
					}
				}
			}
		}
	);

	it('refuses writes rather than keep a single copy', () => {
		const pipeline = settled();
		brokersOf('east')
			.slice(0, 2)
			.forEach((b) => pipeline.kill(b));
		seconds(pipeline, 4);
		const acknowledged = pipeline.counters.acknowledged;
		const waiting = pipeline.outbox;
		seconds(pipeline, 6);
		expect(pipeline.outbox).toBeGreaterThan(waiting + 20);
		// west carries on
		expect(pipeline.counters.acknowledged).toBeGreaterThan(acknowledged);
		brokersOf('east').forEach((b) => pipeline.restart(b));
		correct(pipeline);
	});

	it('goes offline rather than elect a replica that is behind', () => {
		const pipeline = settled();
		const [first, second, third] = brokersOf('east');
		pipeline.kill(third);
		seconds(pipeline, 5);
		pipeline.kill(first);
		pipeline.kill(second);
		pipeline.restart(third);
		seconds(pipeline, 5);
		for (const partition of pipeline.partitions.east.values()) {
			expect(partition.leader).not.toBe(third);
		}
		expect(pipeline.offline).toBeGreaterThan(0);
		pipeline.restart(first);
		pipeline.restart(second);
		correct(pipeline);
	});
});

describe('consumers', () => {
	it('hand a dead member’s partitions to another and ignore what comes twice', () => {
		const pipeline = settled();
		const [dead, survivor] = consumersOf('east');
		pipeline.kill(dead);
		seconds(pipeline, 5);
		expect([...pipeline.groups.east.owners.values()].every((o) => o === survivor)).toBe(true);
		pipeline.restart(dead);
		seconds(pipeline, 3);
		expect(new Set(pipeline.groups.east.owners.values()).size).toBe(2);
		correct(pipeline);
	});

	it('redeliver after a restart without any event taking effect twice', () => {
		const pipeline = settled();
		const before = pipeline.counters.sinkDuplicates;
		for (let i = 0; i < 12; i++) {
			pipeline.restartConsumer(consumersOf(i % 2 ? 'east' : 'west')[i % 2]);
			pipeline.run(730);
		}
		seconds(pipeline, 3);
		expect(pipeline.counters.sinkDuplicates).toBeGreaterThan(before);
		correct(pipeline);
	});

	it('dead-letter what they cannot parse, keep going, and replay it once fixed', () => {
		const pipeline = settled();
		pipeline.poisoning = 0.1;
		seconds(pipeline, 6);
		pipeline.poisoning = 0;
		seconds(pipeline, 6);
		expect(pipeline.counters.deadLettered).toBeGreaterThan(0);
		expect(pipeline.lag('east')).toBeLessThan(15);
		pipeline.replay();
		correct(pipeline);
	});
});

describe('two regions', () => {
	it('keep accepting writes when split, drift apart, and converge when healed', () => {
		const pipeline = settled();
		pipeline.partition(true);
		const applied = pipeline.graphs.east.size;
		seconds(pipeline, 10);
		expect(pipeline.graphs.east.size).toBeGreaterThan(applied + 50);
		expect(pipeline.diverged.length).toBeGreaterThan(0);
		expect(pipeline.mirrorLag('east') + pipeline.mirrors.east.offsets.length).toBeGreaterThan(
			0
		);
		pipeline.partition(false);
		correct(pipeline);
	});

	it('time each incident from its first symptom to recovery', () => {
		const pipeline = settled();
		pipeline.kill(busiestBroker(pipeline));
		seconds(pipeline, 6);
		pipeline.restart(NODES.find((n) => !pipeline.isUp(n.id))!.id);
		seconds(pipeline, 20);
		const incident = pipeline.incidents[0];
		expect(incident.causes).toContain('under-replicated');
		expect(incident.end! - incident.start).toBeGreaterThan(3000);
	});
});

describe('what the safeguards are for', () => {
	it('without them, effects repeat and the regions never agree; the log puts it right', () => {
		const pipeline = settled(5);
		pipeline.setSafeguard('idempotency', false);
		pipeline.setSafeguard('ordering', false);
		pipeline.duplication = 0.3;
		pipeline.loss = 0.05;
		seconds(pipeline, 15);
		pipeline.duplication = 0;
		pipeline.loss = 0;
		pipeline.setSafeguard('idempotency', true);
		pipeline.setSafeguard('ordering', true);
		expect(drain(pipeline)).toBe(true);
		const broken = [...pipeline.safety.broken.keys()];
		expect(broken).toContain('once');
		expect(broken).toContain('monotonic');
		expect(broken).toContain('converge');
		expect(pipeline.rebuild()).toBe(true);
		correct(pipeline, false);
	});
});

describe('the safety checks themselves', () => {
	it('notice an acknowledged event missing from a new leader', () => {
		const safety = new Safety();
		safety.acknowledged('east', 'local-0', ['x#1']);
		safety.elected('east', 'local-0', { ids: new Set() } as never);
		expect(safety.broken.has('durable')).toBe(true);
	});

	it('notice a drained region that never applied something acknowledged', () => {
		const safety = new Safety();
		safety.acknowledged('east', 'local-0', ['x#1']);
		safety.drained({ graphs: { east: new GraphReplica(), west: new GraphReplica() } } as never);
		expect(safety.broken.has('complete')).toBe(true);
	});
});

describe('every scenario', () => {
	it.each(SCENARIOS.map((s) => s.id))('%s ends safe, drained and converged', (id) => {
		const pipeline = settled(3);
		const scenario = SCENARIOS.find((s) => s.id === id)!;
		const playing = new ScenarioRun(scenario, pipeline);
		for (let t = 0; t < scenario.steps.at(-1)!.at + 3000; t += 100) {
			pipeline.run(100);
			playing.tick();
		}
		expect(playing.done).toBe(true);
		expect(drain(pipeline)).toBe(true);
		// the one that switches protections off breaks things, then rebuilds
		safe(pipeline);
		expect(pipeline.diverged).toEqual([]);
		replicasAgree(pipeline, id !== 'no-safeguards');
	});

	it('starts clean even after damage, through the session', () => {
		const session = new PipelineSession(2);
		session.play('no-safeguards');
		session.advance(11_000);
		expect(session.pipeline.safety.broken.size).toBeGreaterThan(0);
		session.play('latency');
		expect(session.pipeline.safety.broken.size).toBe(0);
		expect(session.resolve('BROKER-E1')).toBe('broker-e1');
		expect(session.resolve(graphOf('east'))).toBe('graph-e');
	});
});

describe('chaos', () => {
	// crashes, restarts, splits, loss, duplicates, delay and poison, thick and fast
	it.each(Array.from({ length: 20 }, (_, i) => i + 1))(
		'seed %i: no promise breaks, and both regions converge afterwards',
		(seed) => {
			const pipeline = settled(seed);
			const chance = seeded(seed * 613);
			const any = <T>(items: readonly T[]) => items[Math.floor(chance() * items.length)];
			const ids = NODES.filter((n) => n.kind !== 'graph').map((n) => n.id);
			const brokers = [...brokersOf('east'), ...brokersOf('west')];
			for (let round = 0; round < 130; round++) {
				const roll = chance();
				if (roll < 0.22) pipeline.kill(any(chance() < 0.55 ? brokers : ids));
				else if (roll < 0.48) pipeline.restart(any(chance() < 0.55 ? brokers : ids));
				else if (roll < 0.54) pipeline.partition(chance() < 0.55);
				else if (roll < 0.6) pipeline.setSlow(any(ids), chance() < 0.6);
				else if (roll < 0.68) pipeline.duplication = chance() * 0.4;
				else if (roll < 0.76) pipeline.loss = chance() * 0.25;
				else if (roll < 0.82) pipeline.delay = chance() * 500;
				else if (roll < 0.86) pipeline.poisoning = chance() * 0.1;
				else if (roll < 0.9) pipeline.replay();
				else if (roll < 0.95) pipeline.restartConsumer(any(consumersOf(any(REGIONS))));
				else pipeline.rate = 2 + chance() * 12;
				pipeline.run(60 + chance() * 900);
				safe(pipeline);
			}
			pipeline.repair();
			correct(pipeline);
		},
		60_000
	);
});
