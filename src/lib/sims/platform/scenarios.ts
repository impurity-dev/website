/** Faults worth watching, each a short script: what to do, when, and what to look for. */
import { CONTROLS, MACHINES, STORES, type Cluster } from './cluster';

export type Step = {
	/** Simulated milliseconds after the scenario starts. */
	at: number;
	/** What is happening and what to watch for. */
	note: string;
	run?: (cluster: Cluster) => void;
};

export type Scenario = { id: string; title: string; summary: string; steps: Step[] };

/** The machine running the most instances: losing it shows the most. */
export const busiest = (cluster: Cluster) =>
	[...MACHINES].sort(
		(a, b) => cluster.agents.get(b)!.containers.size - cluster.agents.get(a)!.containers.size
	)[0];

const storeLeader = (cluster: Cluster) => cluster.leader?.id ?? STORES[0];

const deploy = (cluster: Cluster, app: string, version: string) =>
	cluster.request({ at: cluster.now, kind: 'deploy', app, version });

export const SCENARIOS: readonly Scenario[] = [
	{
		id: 'node-failure',
		title: 'Machine dies',
		summary: 'Detection, eviction and rescheduling',
		steps: [
			{
				at: 0,
				note: 'The busiest machine loses power. The ingress retries round its instances at once; the control plane is slower to be sure.',
				run: (c) => void c.kill(busiest(c))
			},
			{
				at: 6500,
				note: 'Heartbeats missed: the machine is NotReady and its instances leave the endpoints.'
			},
			{
				at: 11_000,
				note: 'Still silent, so its instances are evicted, replaced and scheduled elsewhere.'
			},
			{
				at: 18_000,
				note: 'It comes back empty and can take work again.',
				run: (c) => MACHINES.forEach((m) => c.restart(m))
			}
		]
	},
	{
		id: 'node-partition',
		title: 'Machine cut off',
		summary: 'The control plane cannot tell cut from dead',
		steps: [
			{
				at: 0,
				note: 'A healthy machine is partitioned. Its agent keeps its instances running: it has no orders to stop.',
				run: (c) => c.partition([busiest(c)])
			},
			{
				at: 11_000,
				note: 'The control plane cannot tell this from a dead machine, so it replaces them. For a while both copies exist.'
			},
			{
				at: 17_000,
				note: 'It rejoins, learns the newer desired state, and stops the instances that were replaced.',
				run: (c) => void c.heal()
			}
		]
	},
	{
		id: 'store-failover',
		title: 'Store leader dies',
		summary: 'Raft elects another',
		steps: [
			{
				at: 0,
				note: 'The state store leader loses power. No change can be committed until the others elect a new one.',
				run: (c) => void c.kill(storeLeader(c))
			},
			{
				at: 6000,
				note: 'A new leader commits. Controllers just carry on: whatever did not land is still a difference to fix.'
			},
			{
				at: 11_000,
				note: 'The old leader returns and its log is brought up to date.',
				run: (c) => STORES.forEach((s) => c.restart(s))
			}
		]
	},
	{
		id: 'quorum-loss',
		title: 'Store loses quorum',
		summary: 'The control plane freezes, the apps do not',
		steps: [
			{
				at: 0,
				note: 'Two of three store replicas die. Nothing can change now. Watch traffic: what is running keeps serving.',
				run: (c) => STORES.slice(0, 2).forEach((s) => c.kill(s))
			},
			{
				at: 5000,
				note: 'And a machine dies. With no quorum nothing can be rescheduled: capacity is simply down.',
				run: (c) => void c.kill(busiest(c))
			},
			{
				at: 14_000,
				note: 'One replica returns. With two of three, the backlog is reconciled.',
				run: (c) => void c.restart(STORES[0])
			},
			{
				at: 24_000,
				note: 'Everything returns.',
				run: (c) => [...STORES, ...MACHINES].forEach((n) => c.restart(n))
			}
		]
	},
	{
		id: 'controller-partition',
		title: 'Stale controller',
		summary: 'Leases hand over; fencing stops the old holder',
		steps: [
			{
				at: 0,
				note: 'The host running the controllers is cut off. It can still think it is in charge for a moment.',
				run: (c) => c.partition([c.holder('controllers') ?? CONTROLS[0]])
			},
			{
				at: 6000,
				note: 'Its lease expires and the other host takes over under a new epoch. Anything the old one sends is refused.'
			},
			{ at: 12_000, note: 'It rejoins as the standby.', run: (c) => void c.heal() }
		]
	},
	{
		id: 'bad-rollout',
		title: 'Bad release',
		summary: 'A rolling update that stalls, then rolls back',
		steps: [
			{
				at: 0,
				note: 'A release of web that crashes on start is rolled out, a step at a time.',
				run: (c) => {
					c.broken.add('web/v2');
					deploy(c, 'web', 'v2');
				}
			},
			{
				at: 9000,
				note: 'It stalls: the new instance backs off in a crash loop. One old instance was given up, as the budget allows, and the rest keep serving.'
			},
			{
				at: 16_000,
				note: 'Roll back to the version that works.',
				run: (c) => void deploy(c, 'web', 'v1')
			}
		]
	},
	{
		id: 'drain',
		title: 'Drain a machine',
		summary: 'Planned maintenance within disruption budgets',
		steps: [
			{
				at: 0,
				note: 'A machine is drained for maintenance. Instances move one at a time, never taking an app below its minimum.',
				run: (c) =>
					void c.request({
						at: c.now,
						kind: 'cordon',
						node: busiest(c),
						on: true,
						drain: true
					})
			},
			{
				at: 18_000,
				note: 'Maintenance done: it is uncordoned and can be scheduled on again.',
				run: (c) =>
					[...c.truth.machines.values()]
						.filter((m) => m.unschedulable)
						.forEach(
							(m) =>
								void c.request({
									at: c.now,
									kind: 'cordon',
									node: m.name,
									on: false,
									drain: false
								})
						)
			}
		]
	},
	{
		id: 'traffic-spike',
		title: 'Traffic spike',
		summary: 'Autoscaling until the cluster is full',
		steps: [
			{
				at: 0,
				note: 'Traffic to web triples. The instances turn requests away until the autoscaler adds more.',
				run: (c) => void (c.load.web = 84)
			},
			{
				at: 12_000,
				note: 'A machine dies at the peak. If the rest are full, some instances stay Pending.',
				run: (c) => void c.kill(busiest(c))
			},
			{
				at: 24_000,
				note: 'The rush ends. Scale-down waits a while, so a brief dip does not cause flapping.',
				run: (c) => {
					c.load.web = 24;
					MACHINES.forEach((m) => c.restart(m));
				}
			}
		]
	},
	{
		id: 'flaky-network',
		title: 'Flaky network',
		summary: '12% packet loss and slow links',
		steps: [
			{
				at: 0,
				note: 'One message in eight is lost and the rest are slower. Loops simply try again.',
				run: (c) => {
					c.loss = 0.12;
					c.lag = 1.8;
				}
			},
			{
				at: 8000,
				note: 'Safety checks stay green: loss costs time and availability, never correctness.'
			},
			{
				at: 15_000,
				note: 'The network recovers.',
				run: (c) => {
					c.loss = 0;
					c.lag = 1;
				}
			}
		]
	}
];

/** Plays a scenario against a cluster as simulated time passes. */
export class ScenarioRun {
	private next = 0;
	note = '';
	private readonly started: number;

	constructor(
		readonly scenario: Scenario,
		private readonly cluster: Cluster
	) {
		this.started = cluster.now;
		cluster.log('fault', `scenario: ${scenario.title}`);
		this.tick();
	}

	get done() {
		return this.next >= this.scenario.steps.length;
	}

	tick = () => {
		const steps = this.scenario.steps;
		while (!this.done && this.cluster.now - this.started >= steps[this.next].at) {
			const step = steps[this.next++];
			step.run?.(this.cluster);
			this.note = step.note;
		}
	};
}
