/**
 * One region's copy of the operational knowledge graph. Both regions accept writes even
 * when they cannot talk to each other, so the copies must reach the same answer from the
 * same events in any order, delivered any number of times:
 *
 * - statuses and dependencies are last-writer-wins registers ordered by hybrid logical
 *   clock, with the writer's name as the final tie-break;
 * - alert counts are not naturally idempotent, so each event is applied once by its id.
 *
 * Both protections can be switched off, to show what they are for.
 */
import type { Health, OpsEvent, Stamp } from './model';

export const ENTITIES = [
	'gateway',
	'checkout-api',
	'payments-api',
	'payments-db',
	'search-api',
	'search-index',
	'auth-api',
	'user-db',
	'queue',
	'cache'
] as const;

/** Who depends on whom when the sim starts. */
export const SEED_EDGES: readonly (readonly [string, string])[] = [
	['gateway', 'checkout-api'],
	['gateway', 'search-api'],
	['gateway', 'auth-api'],
	['checkout-api', 'payments-api'],
	['checkout-api', 'queue'],
	['payments-api', 'payments-db'],
	['search-api', 'search-index'],
	['search-api', 'cache'],
	['auth-api', 'user-db'],
	['auth-api', 'cache']
];

/** Dependencies that come and go as the system runs. */
export const MOVING_EDGES: readonly (readonly [string, string])[] = [
	['checkout-api', 'cache'],
	['search-api', 'queue'],
	['payments-api', 'queue']
];

export const compareStamps = (a: Stamp, b: Stamp) =>
	a.wall - b.wall || a.logical - b.logical || a.node.localeCompare(b.node);

/**
 * A hybrid logical clock: close to the wall clock, never going backwards, and always
 * ahead of anything it has seen.
 */
export class Clock {
	private wall = 0;
	private logical = 0;

	constructor(private readonly node: string) {}

	tick = (physical: number): Stamp => {
		if (physical > this.wall) [this.wall, this.logical] = [physical, 0];
		else this.logical++;
		return { wall: this.wall, logical: this.logical, node: this.node };
	};

	observe = (seen: Stamp) => {
		if (seen.wall > this.wall || (seen.wall === this.wall && seen.logical > this.logical)) {
			this.wall = seen.wall;
			this.logical = seen.logical;
		}
	};
}

type Register<T> = { value: T; stamp: Stamp };

export type Applied = 'applied' | 'duplicate' | 'stale';

export type Safeguards = {
	/** Ignore an event already applied. */
	idempotency: boolean;
	/** Ignore a write older than what is held. */
	ordering: boolean;
};

export class GraphReplica {
	readonly statuses = new Map<string, Register<Health>>();
	readonly edges = new Map<string, Register<boolean>>(
		SEED_EDGES.map(([a, b]) => [
			`${a}>${b}`,
			{ value: true, stamp: { wall: 0, logical: 0, node: '' } }
		])
	);
	readonly alerts = new Map<string, number>();
	private readonly seen = new Set<string>();
	/** How many times each event has taken effect, to catch what should never happen. */
	readonly effects = new Map<string, number>();
	/** Registers that went backwards: only possible with ordering off. */
	regressions = 0;

	has = (id: string) => this.seen.has(id);

	get size() {
		return this.seen.size;
	}

	apply = (event: OpsEvent, safeguards: Safeguards): Applied => {
		if (safeguards.idempotency && this.seen.has(event.id)) return 'duplicate';
		this.seen.add(event.id);
		this.effects.set(event.id, (this.effects.get(event.id) ?? 0) + 1);
		const { op, entity, stamp } = event;
		if (op.kind === 'alert') {
			this.alerts.set(entity, (this.alerts.get(entity) ?? 0) + 1);
			return 'applied';
		}
		return op.kind === 'status'
			? this.write(this.statuses, entity, op.value, stamp, safeguards)
			: this.write(this.edges, `${entity}>${op.on}`, op.present, stamp, safeguards);
	};

	private write = <T>(
		map: Map<string, Register<T>>,
		key: string,
		value: T,
		stamp: Stamp,
		{ ordering }: Safeguards
	): Applied => {
		const held = map.get(key);
		const older = !!held && compareStamps(stamp, held.stamp) < 0;
		if (older && ordering) return 'stale';
		if (older) this.regressions++;
		map.set(key, { value, stamp });
		return 'applied';
	};

	status = (entity: string): Health => this.statuses.get(entity)?.value ?? 'healthy';

	dependencies = () =>
		[...this.edges]
			.filter(([, r]) => r.value)
			.map(([key]) => key.split('>') as [string, string])
			.sort((a, b) => a.join().localeCompare(b.join()));

	/** Everything that depends on `entity`, directly or not: what its failure would reach. */
	blastRadius = (entity: string): string[] => {
		const dependants = new Map<string, string[]>();
		for (const [from, to] of this.dependencies()) {
			dependants.set(to, [...(dependants.get(to) ?? []), from]);
		}
		const reached = new Set<string>();
		const queue = [entity];
		while (queue.length) {
			for (const next of dependants.get(queue.shift()!) ?? []) {
				if (reached.has(next) || next === entity) continue;
				reached.add(next);
				queue.push(next);
			}
		}
		return [...reached].sort();
	};

	/** Every fact held, as comparable strings. */
	facts = () => {
		const facts = new Map<string, string>();
		for (const [key, r] of this.statuses) facts.set(`status ${key}`, r.value);
		for (const [key, r] of this.edges) if (r.value) facts.set(`edge ${key}`, 'present');
		for (const [key, n] of this.alerts) facts.set(`alerts ${key}`, `${n}`);
		return facts;
	};
}

/** The facts on which two replicas disagree. */
export const divergence = (a: GraphReplica, b: GraphReplica): string[] => {
	const [x, y] = [a.facts(), b.facts()];
	return [...new Set([...x.keys(), ...y.keys()])].filter((k) => x.get(k) !== y.get(k)).sort();
};
