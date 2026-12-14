/** Questions asked of the pipeline by both the panel and the shell. */
import { SLOTS, other, type Trace } from './model';
import { brokersOf, producersOf, regionOf, NODES, type Pipeline } from './system';

const kindOf = (id: string) => NODES.find((n) => n.id === id)!.kind;

/** A node's vital facts, as name and value. */
export const describeNode = (pipeline: Pipeline, id: string): [string, string][] => {
	const region = regionOf(id);
	const status = pipeline.status.get(id)!;
	const state: [string, string] = [
		'state',
		!status.up ? 'down' : status.slow ? 'up, slow' : 'up'
	];
	const kind = kindOf(id);
	if (kind === 'producer') {
		const producer = pipeline.producers.get(id)!;
		return [
			state,
			['events emitted', `${producer.sequence}`],
			['waiting in outbox', `${producer.outbox.reduce((n, b) => n + b.queue.length, 0)}`],
			['delivery', 'at least once, keyed by entity'],
			['idempotency key', `${id}#sequence`]
		];
	}
	if (kind === 'broker') {
		const broker = pipeline.brokers.get(id)!;
		const partitions = [...pipeline.partitions[region]];
		return [
			state,
			['leads', `${partitions.filter(([, p]) => p.leader === id).length} of ${SLOTS.length}`],
			['in sync for', `${partitions.filter(([, p]) => p.inSync.has(id)).length}`],
			...partitions.map(([slot, p]): [string, string] => {
				const replica = broker.get(slot)!;
				const role = p.leader === id ? 'leader' : p.inSync.has(id) ? 'in sync' : 'behind';
				return [slot, `${role} · end ${replica.log.length} · hw ${replica.highWatermark}`];
			})
		];
	}
	if (kind === 'consumer') {
		const group = pipeline.groups[region];
		const held = pipeline.consumers.get(id)!.held;
		const owned = SLOTS.filter((s) => group.owners.get(s) === id);
		return [
			state,
			['group generation', `${group.generation}`],
			['partitions', `${owned.length}`],
			...owned.map((slot): [string, string] => [
				slot,
				`at ${held.get(slot)?.offset ?? '-'} · committed ${group.offsets.get(slot)}`
			])
		];
	}
	if (kind === 'mirror') {
		return [
			state,
			['copies', `${other(region)} → ${region}`],
			['records behind', `${pipeline.mirrorLag(region)}`],
			['offsets', pipeline.mirrors[region].offsets.join(' / ')],
			['moves offset', 'only after the copy commits']
		];
	}
	const graph = pipeline.graphs[region];
	return [
		['events applied', `${graph.size}`],
		['dependencies', `${graph.dependencies().length}`],
		['dead letters', `${pipeline.deadLetters[region].length}`],
		['written by', `${brokersOf(region).length} brokers, via consumers`],
		['sources', [...producersOf(region), `${other(region)} (mirrored)`].join(', ')]
	];
};

export type Stage = { label: string; from: number; to: number };

/** The hops of one event, as times after it was born. */
export const traceStages = (trace: Trace): Stage[] => {
	const home = trace.origin;
	const away = other(home);
	const stages: [string, number | undefined, number | undefined][] = [
		['produce + replicate', trace.born, trace.committed],
		['wait for consumer', trace.committed, trace.consumed],
		[`apply to ${home} graph`, trace.consumed, trace.applied[home]],
		[`mirror to ${away}`, trace.committed, trace.mirrored],
		[`apply to ${away} graph`, trace.mirrored, trace.applied[away]]
	];
	return stages.flatMap(([label, from, to]) =>
		from === undefined || to === undefined
			? []
			: [{ label, from: from - trace.born, to: Math.max(from, to) - trace.born }]
	);
};

const finished = (t: Trace) =>
	t.applied.east !== undefined && t.applied.west !== undefined && t.mirrored !== undefined;

/** The newest event to have reached both graphs. */
export const latestTrace = (pipeline: Pipeline) => [...pipeline.traces.values()].findLast(finished);

/** The recent event that took longest to get everywhere. */
export const slowestTrace = (pipeline: Pipeline, window = 15_000) => {
	const total = (t: Trace) => Math.max(t.applied.east!, t.applied.west!) - t.born;
	let worst: Trace | undefined;
	for (const trace of pipeline.traces.values()) {
		if (trace.born < pipeline.now - window || !finished(trace)) continue;
		if (!worst || total(trace) > total(worst)) worst = trace;
	}
	return worst;
};
