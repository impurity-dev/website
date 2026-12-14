/**
 * The control loops. Each is level-triggered: it looks at the state as its host last saw
 * it, works out what differs from what is wanted, and asks for the next small step. A lost
 * or refused request needs no handling: the difference is still there next time round.
 */
import {
	cpuUsed,
	floorOf,
	instancesOf,
	NODE_CPU,
	readyOf,
	type ClusterState,
	type Command,
	type Fence,
	type Instance
} from './state';
import type { EventKind } from './types';

export const CONTROL = {
	/** Silence after which a machine is not ready. */
	nodeGrace: 5000,
	/** Silence after which its instances are replaced. */
	evictAfter: 9000,
	/** Requests a second one instance is scaled to carry. */
	targetLoad: 7,
	/** How long load must stay low before scaling down. */
	scaleDownAfter: 15_000,
	surge: 1
} as const;

export type Propose = (id: string, command: Command) => void;

export type LoopContext = {
	now: number;
	state: ClusterState;
	fence: Fence;
	/** When this host took the lease: it distrusts its own view for a grace period. */
	since: number;
	propose: Propose;
	/** Log once per `key`, so a condition that persists is reported when it appears. */
	note: (key: string, kind: EventKind, text: string) => void;
	random: () => number;
};

const suffix = (random: () => number) =>
	Math.floor(random() * 36 ** 4)
		.toString(36)
		.padStart(4, '0');

/** Mark silent machines not ready, then replace what ran on them. */
export const nodeLifecycle = ({ now, state, fence, since, propose, note }: LoopContext) => {
	if (now - since < CONTROL.nodeGrace) return;
	const machines = [...state.machines.values()];
	const silent = machines.filter((m) => now - m.beat > CONTROL.nodeGrace);
	for (const m of silent) {
		if (!m.ready) continue;
		note(`unready/${m.name}/${m.beat}`, 'fault', `${m.name} is silent: marked NotReady`);
		propose(`unready:${m.name}:${m.beat}:${fence.epoch}`, {
			at: now,
			kind: 'unready',
			node: m.name,
			seenBeat: m.beat,
			fence
		});
	}
	// if most of the fleet looks dead, the likelier fault is here: evict nothing
	if (silent.length > machines.length / 2) {
		note(
			`storm/${fence.epoch}`,
			'fault',
			`${silent.length}/${machines.length} machines silent at once: holding all evictions`
		);
		return;
	}
	for (const m of silent) {
		if (now - m.beat <= CONTROL.evictAfter || m.ready) continue;
		for (const instance of state.instances.values()) {
			if (instance.node !== m.name) continue;
			note(
				`evict/${instance.name}`,
				'schedule',
				`${instance.name} evicted from lost ${m.name}`
			);
			propose(`lost:${instance.name}:${fence.epoch}`, {
				at: now,
				kind: 'delete',
				name: instance.name,
				planned: false,
				fence
			});
		}
	}
};

/** Which instance costs least to lose: unplaced, then unready, then from the fullest app node. */
const leastValuable = (state: ClusterState, instances: Instance[]) => {
	const crowd = (i: Instance) => instances.filter((o) => o.node === i.node).length;
	return [...instances].sort(
		(a, b) =>
			Number(!!a.node) - Number(!!b.node) ||
			Number(a.ready) - Number(b.ready) ||
			crowd(b) - crowd(a) ||
			a.name.localeCompare(b.name)
	)[0];
};

/** Keep each app at its replica count and version, replacing old ones a step at a time. */
export const rollout = (loop: LoopContext) => {
	const { now, state, fence, propose, note, random } = loop;
	for (const app of state.apps.values()) {
		const all = instancesOf(state, app.name);
		const current = all.filter((i) => i.version === app.version);
		const old = all.filter((i) => i.version !== app.version);
		const room = app.replicas + (old.length ? CONTROL.surge : 0) - all.length;
		const missing = Math.min(room, app.replicas - current.length);
		for (let n = 0; n < missing; n++) {
			const name = `${app.name}-${suffix(random)}`;
			propose(`create:${name}`, {
				at: now,
				kind: 'create',
				name,
				app: app.name,
				version: app.version,
				fence
			});
		}
		let surplus: Instance | undefined;
		if (old.length) {
			const victim = leastValuable(state, old);
			const spare = !victim.ready || readyOf(state, app.name) - 1 >= floorOf(app);
			if (spare && all.length >= app.replicas) surplus = victim;
			const failing = current.find((i) => i.phase === 'CrashLoop' && i.restarts >= 2);
			if (failing) {
				note(
					`stalled/${app.name}/${app.version}`,
					'rollout',
					`rollout of ${app.name} ${app.version} stalled: new instances crash. ${old.length} old ones keep serving`
				);
			}
		} else if (all.length > app.replicas) surplus = leastValuable(state, all);
		else if (current.length === app.replicas && current.every((i) => i.ready) && app.previous) {
			note(
				`done/${app.name}/${app.version}`,
				'rollout',
				`${app.name} ${app.version} is fully rolled out`
			);
		}
		if (surplus) {
			propose(`trim:${surplus.name}:${state.revision >> 3}`, {
				at: now,
				kind: 'delete',
				name: surplus.name,
				planned: true,
				fence
			});
		}
	}
};

/** Empty a draining machine, one instance at a time, as budgets allow. */
export const drain = ({ now, state, fence, propose, note }: LoopContext) => {
	for (const machine of state.machines.values()) {
		if (!machine.draining) continue;
		const here = [...state.instances.values()].filter((i) => i.node === machine.name);
		if (!here.length) {
			note(`drained/${machine.name}`, 'schedule', `${machine.name} is drained`);
			continue;
		}
		const movable = here.find((i) => {
			const app = state.apps.get(i.app)!;
			// wait for earlier replacements before taking another
			const settled = instancesOf(state, app.name).every(
				(o) => o.ready || o.node === machine.name
			);
			return settled && (!i.ready || readyOf(state, app.name) - 1 >= floorOf(app));
		});
		if (!movable) {
			note(
				`waiting/${machine.name}`,
				'schedule',
				`drain of ${machine.name} waits: a disruption budget has no room yet`
			);
			continue;
		}
		note(
			`move/${movable.name}`,
			'schedule',
			`draining ${machine.name}: evicting ${movable.name}`
		);
		propose(`drain:${movable.name}:${state.revision >> 3}`, {
			at: now,
			kind: 'delete',
			name: movable.name,
			planned: true,
			fence
		});
	}
};

/** Track load: out at once, back in only once it has stayed low. */
export const autoscale = (
	{ now, state, fence, propose, note }: LoopContext,
	load: Record<string, number>,
	low: Map<string, number>
) => {
	for (const app of state.apps.values()) {
		if (!app.autoscale) continue;
		const { min, max } = app.autoscale;
		const wanted = Math.max(
			min,
			Math.min(max, Math.ceil((load[app.name] ?? 0) / CONTROL.targetLoad))
		);
		if (wanted >= app.replicas) low.delete(app.name);
		else if (!low.has(app.name)) low.set(app.name, now);
		const shrink = wanted < app.replicas && now - low.get(app.name)! >= CONTROL.scaleDownAfter;
		if (wanted > app.replicas || shrink) {
			note(
				`scale/${app.name}/${app.replicas}>${wanted}`,
				'schedule',
				`autoscaler: ${app.name} ${app.replicas} → ${wanted} for ${Math.round(load[app.name] ?? 0)} req/s`
			);
			propose(`scale:${app.name}:${wanted}:${state.revision >> 4}`, {
				at: now,
				kind: 'scale',
				app: app.name,
				replicas: wanted,
				fence
			});
		}
	}
};

/** Place waiting instances: filter to machines that can take them, then prefer spread. */
export const schedule = ({ now, state, fence, propose, note }: LoopContext) => {
	const used = new Map([...state.machines.keys()].map((n) => [n, cpuUsed(state, n)]));
	const placed = new Map<string, number>();
	const key = (node: string, app: string) => `${node}/${app}`;
	for (const i of state.instances.values()) {
		if (i.node) placed.set(key(i.node, i.app), (placed.get(key(i.node, i.app)) ?? 0) + 1);
	}
	let unplaced = 0;
	for (const instance of state.instances.values()) {
		if (instance.node) continue;
		const { cpu } = state.apps.get(instance.app)!;
		const fits = [...state.machines.values()].filter(
			(m) => m.ready && !m.unschedulable && used.get(m.name)! + cpu <= NODE_CPU
		);
		if (!fits.length) {
			unplaced++;
			continue;
		}
		const score = (name: string) =>
			(placed.get(key(name, instance.app)) ?? 0) * 100 + used.get(name)!;
		const best = fits.sort((a, b) => score(a.name) - score(b.name))[0].name;
		used.set(best, used.get(best)! + cpu);
		placed.set(key(best, instance.app), (placed.get(key(best, instance.app)) ?? 0) + 1);
		propose(`bind:${instance.name}:${best}:${state.revision >> 3}`, {
			at: now,
			kind: 'bind',
			name: instance.name,
			node: best,
			fence
		});
	}
	if (unplaced) {
		note(
			`pending/${fence.epoch}/${Math.floor(now / 15_000)}`,
			'schedule',
			`${unplaced} instance(s) stay Pending: no ready machine has room`
		);
	}
};
