/** One running cluster, shared by the panel and the terminal. */
import { Runner } from '#lib/sims/viz';
import { Cluster, NODES, STORES } from './cluster';
import { SCENARIOS, ScenarioRun } from './scenarios';
import type { NodeId } from './types';

/** Long enough to have elected a leader and begun serving before anyone looks. */
const WARM_UP = 15_000;

export class SimSession extends Runner {
	cluster!: Cluster;
	scenario: ScenarioRun | undefined;

	constructor(private readonly seed = 7) {
		super();
		this.reset();
	}

	reset = () => {
		this.cluster = new Cluster(this.seed);
		this.cluster.run(WARM_UP);
		// the charts start from a running system, not from switching it on
		this.cluster.history.length = 0;
		this.scenario = undefined;
		this.changed();
	};

	advance = (ms: number) => {
		this.cluster.run(ms);
		this.scenario?.tick();
	};

	play = (id: string) => {
		const scenario = SCENARIOS.find((s) => s.id === id);
		if (!scenario) return false;
		// start from a healthy system, so what is seen is the scenario's doing
		this.heal();
		this.paused = false;
		this.scenario = new ScenarioRun(scenario, this.cluster);
		this.changed();
		return true;
	};

	repair = () => {
		this.scenario = undefined;
		this.heal();
		this.changed();
	};

	private heal = () => {
		const { cluster } = this;
		cluster.repair();
		for (const machine of cluster.truth.machines.values()) {
			if (!machine.unschedulable) continue;
			cluster.request({
				at: cluster.now,
				kind: 'cordon',
				node: machine.name,
				on: false,
				drain: false
			});
		}
		for (const app of cluster.truth.apps.values()) {
			if (cluster.broken.has(`${app.name}/${app.version}`)) {
				cluster.request({
					at: cluster.now,
					kind: 'deploy',
					app: app.name,
					version: app.previous!
				});
			}
		}
	};

	/** A node by name; `leader` is whichever store replica leads now. */
	resolve = (name: string): NodeId | undefined => {
		const wanted = name.toLowerCase();
		if (wanted === 'leader') return this.cluster.leader?.id;
		return NODES.find((n) => n.id === wanted)?.id;
	};

	/** Move a node across the partition, or back. */
	toggleCut = (id: NodeId) => {
		const side = NODES.map((n) => n.id).filter((other) => {
			const cut = this.cluster.status.get(other)!.cut;
			return other === id ? !cut : cut;
		});
		if (side.length) this.cluster.partition(side);
		else this.cluster.heal();
		this.changed();
	};

	/** The next version number for an app: releases only move forward. */
	nextVersion = (app: string) => {
		const { version, previous } = this.cluster.truth.apps.get(app)!;
		const number = (v: string | undefined) => Number(v?.slice(1) ?? 0);
		return `v${Math.max(number(version), number(previous)) + 1}`;
	};

	/** Roll out a new version; a bad one crashes on start. */
	release = (app: string, bad = false) => {
		const version = this.nextVersion(app);
		if (bad) this.cluster.broken.add(`${app}/${version}`);
		const sent = this.cluster.request({ at: this.cluster.now, kind: 'deploy', app, version });
		this.changed();
		return sent ? version : undefined;
	};

	rollback = (app: string) => {
		const { previous } = this.cluster.truth.apps.get(app)!;
		if (!previous) return undefined;
		const sent = this.cluster.request({
			at: this.cluster.now,
			kind: 'deploy',
			app,
			version: previous
		});
		this.changed();
		return sent ? previous : undefined;
	};

	scale = (app: string, replicas: number) => {
		const sent = this.cluster.request({
			at: this.cluster.now,
			kind: 'scale',
			app,
			replicas: Math.max(0, Math.min(16, replicas))
		});
		this.changed();
		return sent;
	};

	cordon = (node: NodeId, on: boolean, drain = false) => {
		const sent = this.cluster.request({
			at: this.cluster.now,
			kind: 'cordon',
			node,
			on,
			drain
		});
		this.changed();
		return sent;
	};

	get quorum() {
		const live = STORES.filter((id) => this.cluster.isUp(id)).length;
		return { live, needed: Math.floor(STORES.length / 2) + 1, total: STORES.length };
	}
}
