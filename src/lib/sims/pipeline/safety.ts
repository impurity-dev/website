/**
 * The promises the pipeline makes, checked as it runs. With its safeguards on, no fault
 * may break one. Switching a safeguard off shows which it was holding up.
 */
import { divergence, compareStamps, type GraphReplica } from './graph';
import type { OpsEvent, Region, Slot, Stamp } from './model';
import type { Pipeline, Replica } from './system';

export type Invariant = 'durable' | 'once' | 'monotonic' | 'complete' | 'converge';

export const INVARIANTS: Record<Invariant, string> = {
	durable: 'No acknowledged event is lost when leadership moves',
	once: 'No event takes effect twice in a graph',
	monotonic: 'No fact in a graph goes back to an older version',
	complete: 'Once drained, both regions have applied every acknowledged event',
	converge: 'Once drained, both regions hold the same graph'
};

export class Safety {
	readonly broken = new Map<Invariant, string>();
	checked = 0;
	/** Acknowledged event ids, per region and partition. */
	private readonly acked = new Map<string, Set<string>>();
	private readonly ids = new Set<string>();
	private readonly newest = new Map<string, Stamp>();

	check = (invariant: Invariant, holds: boolean, why: () => string) => {
		this.checked++;
		if (!holds && !this.broken.has(invariant)) this.broken.set(invariant, why());
	};

	/** The graphs are being rebuilt: what was said about the old ones no longer applies. */
	forgetGraphs = () => {
		for (const invariant of ['once', 'monotonic', 'complete', 'converge'] as const)
			this.broken.delete(invariant);
		this.newest.clear();
	};

	acknowledged = (region: Region, slot: Slot, ids: readonly string[]) => {
		const key = `${region}/${slot}`;
		const set = this.acked.get(key) ?? new Set<string>();
		this.acked.set(key, set);
		for (const id of ids) {
			set.add(id);
			if (slot.startsWith('local')) this.ids.add(id);
		}
	};

	elected = (region: Region, slot: Slot, replica: Replica) => {
		const missing = [...(this.acked.get(`${region}/${slot}`) ?? [])].find(
			(id) => !replica.ids.has(id)
		);
		this.check('durable', !missing, () => `${region} ${slot}: the new leader lacks ${missing}`);
	};

	applied = (region: Region, event: OpsEvent, graph: GraphReplica) => {
		const times = graph.effects.get(event.id)!;
		this.check(
			'once',
			times === 1,
			() => `${event.id} took effect ${times} times in ${region}`
		);
		if (event.op.kind === 'alert') return;
		const key = `${region}/${event.op.kind}/${event.entity}/${event.op.kind === 'depends' ? event.op.on : ''}`;
		const register =
			event.op.kind === 'status'
				? graph.statuses.get(event.entity)
				: graph.edges.get(`${event.entity}>${event.op.on}`);
		const before = this.newest.get(key);
		const now = register!.stamp;
		this.check(
			'monotonic',
			!before || compareStamps(now, before) >= 0,
			() => `${region}: ${event.entity} went back to an older ${event.op.kind}`
		);
		if (!before || compareStamps(now, before) > 0) this.newest.set(key, now);
	};

	drained = (pipeline: Pipeline) => {
		for (const region of ['east', 'west'] as const) {
			const graph = pipeline.graphs[region];
			const missing = [...this.ids].find((id) => !graph.has(id));
			this.check('complete', !missing, () => `${region} never applied ${missing}`);
		}
		const differ = divergence(pipeline.graphs.east, pipeline.graphs.west);
		this.check(
			'converge',
			!differ.length,
			() => `the regions disagree on ${differ.slice(0, 3).join(', ')}`
		);
	};
}
