/**
 * What the apps do for their users: requests arrive at the edge, are balanced over the
 * instances the control plane says are ready, and are answered unless that instance is gone,
 * cut off, hung or already carrying all it can. The edge learns which instances are ready by
 * asking the control plane every so often, so it is a little behind. A request that finds a
 * dead instance is tried once more on another.
 *
 * Simplification: this traffic is only counted, never sent through the machines of the
 * request path; it is the apps' own load, shown beside the city's.
 */
import type { MachineId } from '#lib/sims/topology';
import type { Containers } from './containers';
import type { Fleet } from './fleet';

export const SERVING = {
	/** Requests a second one instance can carry before it turns them away. */
	capacity: 11,
	/** How often the edge asks which instances are ready. */
	ask: 400,
	window: 10_000,
	sample: 500,
	history: 120,
	/** How long a request is shown crossing, for those who draw it. */
	shown: 520
} as const;

export type AppSample = { at: number; ok: number; failed: number; ready: number; pending: number };
type Endpoints = Record<string, { name: string; node: MachineId }[]>;

export type ServingWorld = {
	step: number;
	random: () => number;
	/** The control plane's copy of the fleet, if it can be asked. */
	fleet: () => Fleet | undefined;
	containers: (node: MachineId) => Containers | undefined;
	isUp: (id: MachineId) => boolean;
	/** The edge machine requests arrive at, if one is up. */
	edge: () => MachineId | undefined;
	reachable: (a: MachineId, b: MachineId) => boolean;
	loss: () => number;
	load: Readonly<Record<string, number>>;
};

export type ServingProps = {
	w: ServingWorld;
};

export class Serving {
	served = 0;
	failed = 0;
	readonly history: AppSample[] = [];
	/** The last requests, for drawing: where they went and when. */
	readonly shown: { at: number; to: MachineId; ok: boolean }[] = [];
	private endpoints: Endpoints = {};
	private asked = -Infinity;
	private turn = 0;
	private traffic: { at: number; ok: boolean }[] = [];
	private owed: Record<string, number> = {};
	private carried = new Map<string, number>();
	private second = 0;
	private sampled = 0;

	private readonly w: ServingWorld;

	constructor(props: ServingProps) {
		const { w } = props;
		this.w = w;
	}

	tick = (now: number) => {
		const edge = this.w.edge();
		while (this.shown.length && now - this.shown[0].at >= SERVING.shown) this.shown.shift();
		if (edge) {
			if (now - this.asked >= SERVING.ask) {
				this.asked = now;
				const fleet = this.w.fleet();
				if (fleet) {
					const byApp: Endpoints = {};
					for (const i of fleet.instances.values())
						if (i.ready && i.node)
							(byApp[i.app] ??= []).push({ name: i.name, node: i.node });
					this.endpoints = byApp;
				}
			}
			const second = Math.floor(now / 1000);
			if (second !== this.second) {
				this.second = second;
				this.carried.clear();
			}
			for (const [app, rate] of Object.entries(this.w.load)) {
				this.owed[app] = (this.owed[app] ?? 0) + (rate * this.w.step) / 1000;
				for (; this.owed[app] >= 1; this.owed[app]--) this.serve(app, edge, now);
			}
		}
		if (now - this.sampled >= SERVING.sample) this.measure(now);
	};

	/** Whether a request sent to an instance would be answered. */
	private answers = (name: string, node: MachineId, edge: MachineId) => {
		if (!this.w.isUp(node) || !this.w.reachable(edge, node)) return false;
		const c = this.w.containers(node)?.running.get(name);
		if (!c || c.phase !== 'Running' || !c.ready || c.hungAt !== undefined) return false;
		if (this.w.random() < this.w.loss() ** 2) return false;
		const carried = this.carried.get(name) ?? 0;
		if (carried >= SERVING.capacity) return false;
		this.carried.set(name, carried + 1);
		return true;
	};

	private serve = (app: string, edge: MachineId, now: number) => {
		const pool = this.endpoints[app] ?? [];
		let ok = false;
		let target: MachineId | undefined;
		// one retry on a different instance covers one that has just gone
		for (let attempt = 0; attempt < 2 && !ok && pool.length; attempt++) {
			const endpoint = pool[this.turn++ % pool.length];
			target = endpoint.node;
			ok = this.answers(endpoint.name, endpoint.node, edge);
		}
		if (ok) this.served++;
		else this.failed++;
		this.traffic.push({ at: now, ok });
		if (target && (this.traffic.length % 4 === 0 || !ok))
			this.shown.push({ at: now, to: target, ok });
	};

	/** Over the last ten seconds. */
	get recent() {
		const ok = this.traffic.filter((r) => r.ok).length;
		const total = this.traffic.length;
		return { ok, total, success: total ? ok / total : 1 };
	}

	private measure = (now: number) => {
		this.sampled = now;
		this.traffic = this.traffic.filter((r) => r.at > now - SERVING.window);
		const since = this.traffic.filter((r) => r.at > now - SERVING.sample);
		const rate = 1000 / SERVING.sample;
		const fleet = this.w.fleet();
		this.history.push({
			at: now,
			ok: since.filter((r) => r.ok).length * rate,
			failed: since.filter((r) => !r.ok).length * rate,
			ready: fleet ? fleet.readyCount : 0,
			pending: fleet ? fleet.pending : 0
		});
		if (this.history.length > SERVING.history) this.history.shift();
	};
}
