/**
 * What the city can tell about itself by watching its machines talk: how much traffic runs
 * between each pair of wards, how busy each machine is, and the path one traced request took.
 * Only watching: nothing here changes what the machines do. Pure; the caller supplies the time.
 */
import { machine as machineOf, type StateMachineId, type WardId } from '#lib/sims/topology';
import type { Message } from './messages';

/** The kinds of message that are the city's work, as against its own upkeep (consensus, heartbeats). */
const TRAFFIC = new Set<Message['type']>([
	'req',
	'res',
	'produce',
	'produced',
	'records',
	'apply',
	'applied',
	'ship',
	'shipped',
	'invalidate',
	'adopt'
]);
export const isTraffic = (message: Message) => TRAFFIC.has(message.type);

/** How far back a rate looks, in ms. */
export const WINDOW = 2000;
const KEEP = 4000;
/** Hops kept for each traced request, and traces kept. */
const HOPS = 80;
const TRACES = 12;

export type Hop = {
	at: number;
	from: StateMachineId;
	to: StateMachineId;
	/** `req` going in, `res` coming back, `ok` false when it was refused. */
	what: 'req' | 'res';
	ok?: boolean;
	error?: string;
};

export type Trace = {
	id: string;
	started: number;
	hops: Hop[];
	done?: { at: number; ok: boolean };
};

const key = (a: WardId, b: WardId) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export class Telemetry {
	private readonly between = new Map<string, number[]>();
	private readonly failed = new Map<string, number[]>();
	private readonly arrivals = new Map<StateMachineId, number[]>();
	private readonly traceOf = new Map<string, string>();
	readonly traces = new Map<string, Trace>();

	/** A message is sent. */
	note = (now: number, from: StateMachineId, to: StateMachineId, message: Message) => {
		if (message.type === 'req' && message.trace) this.follow(now, from, to, message);
		else if (message.type === 'res' && this.traceOf.has(message.id))
			this.follow(now, from, to, message);
		if (!isTraffic(message)) return;
		const [a, b] = [machineOf(from).ward, machineOf(to).ward];
		if (a !== b) {
			this.push(this.between, key(a, b), now);
			if (message.type === 'res' && !message.ok) this.push(this.failed, key(a, b), now);
		}
		this.push(this.arrivals, to, now);
	};

	private push = <K>(table: Map<K, number[]>, at: K, now: number) => {
		let times = table.get(at);
		if (!times) table.set(at, (times = []));
		times.push(now);
		// old news is dropped as new comes in
		while (times.length && times[0] < now - KEEP) times.shift();
	};

	private count = (times: number[] | undefined, now: number) =>
		(times ?? []).filter((t) => t >= now - WINDOW).length / (WINDOW / 1000);

	/** Messages a second between two wards, both ways, lately. */
	rate = (a: WardId, b: WardId, now: number) => this.count(this.between.get(key(a, b)), now);

	/** Of those, refusals a second. */
	failures = (a: WardId, b: WardId, now: number) => this.count(this.failed.get(key(a, b)), now);

	/** Messages a second a machine is receiving, lately. */
	load = (machine: StateMachineId, now: number) => this.count(this.arrivals.get(machine), now);

	// ── following one request ───────────────────────────────────────────────

	/** Start following a request, by the name it will be traced under. */
	begin = (id: string, now: number) => {
		this.traces.set(id, { id, started: now, hops: [] });
		while (this.traces.size > TRACES) this.traces.delete(this.traces.keys().next().value!);
	};

	finish = (id: string, now: number, ok: boolean) => {
		const trace = this.traces.get(id);
		if (trace) trace.done = { at: now, ok };
	};

	private follow = (now: number, from: StateMachineId, to: StateMachineId, message: Message) => {
		const id =
			message.type === 'req'
				? message.trace!
				: (this.traceOf.get((message as { id: string }).id) ?? '');
		const trace = this.traces.get(id);
		if (!trace) return;
		if (message.type === 'req') this.traceOf.set(message.id, id);
		if (trace.hops.length >= HOPS) return;
		trace.hops.push(
			message.type === 'req'
				? { at: now, from, to, what: 'req' }
				: message.type === 'res'
					? { at: now, from, to, what: 'res', ok: message.ok, error: message.error }
					: { at: now, from, to, what: 'req' }
		);
	};
}
