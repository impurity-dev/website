/**
 * The cluster's desired and observed state, and the only ways to change it. It is a
 * replicated state machine: every replica applies the same committed commands in the same
 * order, so `apply` is deterministic and reads no clock but the command's own. Commands
 * carry their preconditions, so a stale or repeated one simply does nothing.
 */
export const NODE_CPU = 8;
export const LEASE_TTL = 3000;

export type Phase = 'Pending' | 'Starting' | 'Running' | 'CrashLoop';

export type InstanceReport = { name: string; phase: Phase; ready: boolean; restarts: number };

export type Instance = InstanceReport & {
	app: string;
	version: string;
	node: string | undefined;
};

export type App = {
	name: string;
	replicas: number;
	cpu: number;
	version: string;
	previous: string | undefined;
	/** Planned changes never leave fewer ready than this. */
	minAvailable: number;
	/** Takes user traffic through the ingress. */
	serves: boolean;
	autoscale: { min: number; max: number } | undefined;
};

export type Machine = {
	name: string;
	ready: boolean;
	unschedulable: boolean;
	draining: boolean;
	/** When its agent was last heard from. */
	beat: number;
};

export type LeaseName = 'scheduler' | 'controllers';
export type Lease = { holder: string | undefined; epoch: number; renewed: number };

/** Proof that a command comes from whoever holds a lease now. */
export type Fence = { lease: LeaseName; who: string; epoch: number };

export type Command = { at: number } & (
	| { kind: 'lease'; lease: LeaseName; who: string }
	| { kind: 'beat'; node: string; instances: InstanceReport[] }
	| { kind: 'unready'; node: string; seenBeat: number; fence: Fence }
	| { kind: 'create'; name: string; app: string; version: string; fence: Fence }
	| { kind: 'bind'; name: string; node: string; fence: Fence }
	/** `planned` deletions respect the app's minimum; those replacing lost machines cannot. */
	| { kind: 'delete'; name: string; planned: boolean; fence: Fence | undefined }
	| { kind: 'scale'; app: string; replicas: number; fence?: Fence }
	| { kind: 'deploy'; app: string; version: string }
	| { kind: 'cordon'; node: string; on: boolean; drain: boolean }
);

/** `fenced`: from a stale lease holder. `conflict`: the world had moved on. */
export type Result = 'ok' | 'fenced' | 'conflict' | 'refused';

export type ClusterState = {
	/** How many log entries have been applied. */
	revision: number;
	apps: Map<string, App>;
	instances: Map<string, Instance>;
	machines: Map<string, Machine>;
	leases: Record<LeaseName, Lease>;
};

export const APPS: readonly App[] = [
	{
		name: 'web',
		replicas: 4,
		cpu: 2,
		version: 'v1',
		previous: undefined,
		minAvailable: 3,
		serves: true,
		autoscale: { min: 4, max: 14 }
	},
	{
		name: 'api',
		replicas: 3,
		cpu: 2,
		version: 'v1',
		previous: undefined,
		minAvailable: 2,
		serves: true,
		autoscale: { min: 3, max: 8 }
	},
	{
		name: 'jobs',
		replicas: 2,
		cpu: 1,
		version: 'v1',
		previous: undefined,
		minAvailable: 1,
		serves: false,
		autoscale: undefined
	}
];

export const initialState = (machines: readonly string[]): ClusterState => ({
	revision: 0,
	apps: new Map(APPS.map((app) => [app.name, { ...app }])),
	instances: new Map(),
	machines: new Map(
		machines.map((name) => [
			name,
			{ name, ready: false, unschedulable: false, draining: false, beat: 0 }
		])
	),
	leases: {
		scheduler: { holder: undefined, epoch: 0, renewed: 0 },
		controllers: { holder: undefined, epoch: 0, renewed: 0 }
	}
});

export const instancesOf = (state: ClusterState, app: string) =>
	[...state.instances.values()].filter((i) => i.app === app);

export const readyOf = (state: ClusterState, app: string) =>
	instancesOf(state, app).filter((i) => i.ready).length;

export const cpuUsed = (state: ClusterState, node: string) =>
	[...state.instances.values()].reduce(
		(sum, i) => sum + (i.node === node ? state.apps.get(i.app)!.cpu : 0),
		0
	);

/** The fewest of an app that planned changes may leave ready. */
export const floorOf = (app: App) => Math.max(0, Math.min(app.minAvailable, app.replicas - 1));

const holds = (state: ClusterState, fence: Fence) => {
	const lease = state.leases[fence.lease];
	return lease.holder === fence.who && lease.epoch === fence.epoch;
};

/** Apply one committed command. */
export const apply = (state: ClusterState, command: Command): Result => {
	if ('fence' in command && command.fence && !holds(state, command.fence)) return 'fenced';
	switch (command.kind) {
		case 'lease': {
			const lease = state.leases[command.lease];
			const mine = lease.holder === command.who;
			if (!mine && lease.holder && command.at - lease.renewed < LEASE_TTL) return 'refused';
			// every change of hands starts a new epoch, which fences off the old holder
			if (!mine) lease.epoch++;
			lease.holder = command.who;
			lease.renewed = Math.max(lease.renewed, command.at);
			return 'ok';
		}
		case 'beat': {
			const machine = state.machines.get(command.node);
			if (!machine || command.at < machine.beat) return 'conflict';
			machine.beat = command.at;
			machine.ready = true;
			const reported = new Map(command.instances.map((r) => [r.name, r]));
			for (const instance of state.instances.values()) {
				if (instance.node !== command.node) continue;
				const report = reported.get(instance.name);
				Object.assign(
					instance,
					report ?? { phase: 'Starting', ready: false, restarts: instance.restarts }
				);
			}
			return 'ok';
		}
		case 'unready': {
			const machine = state.machines.get(command.node);
			// only if nothing has been heard since the decision was made
			if (!machine?.ready || machine.beat !== command.seenBeat) return 'conflict';
			machine.ready = false;
			for (const instance of state.instances.values()) {
				if (instance.node === command.node) instance.ready = false;
			}
			return 'ok';
		}
		case 'create': {
			if (state.instances.has(command.name)) return 'conflict';
			const app = state.apps.get(command.app);
			if (!app || app.version !== command.version) return 'conflict';
			state.instances.set(command.name, {
				name: command.name,
				app: command.app,
				version: command.version,
				node: undefined,
				phase: 'Pending',
				ready: false,
				restarts: 0
			});
			return 'ok';
		}
		case 'bind': {
			const instance = state.instances.get(command.name);
			const machine = state.machines.get(command.node);
			if (!instance || instance.node || !machine) return 'conflict';
			if (!machine.ready || machine.unschedulable) return 'refused';
			if (cpuUsed(state, command.node) + state.apps.get(instance.app)!.cpu > NODE_CPU)
				return 'refused';
			instance.node = command.node;
			instance.phase = 'Starting';
			return 'ok';
		}
		case 'delete': {
			const instance = state.instances.get(command.name);
			if (!instance) return 'conflict';
			const app = state.apps.get(instance.app)!;
			if (command.planned && instance.ready && readyOf(state, app.name) - 1 < floorOf(app))
				return 'refused';
			state.instances.delete(command.name);
			return 'ok';
		}
		case 'scale': {
			const app = state.apps.get(command.app);
			if (!app) return 'conflict';
			app.replicas = command.replicas;
			return 'ok';
		}
		case 'deploy': {
			const app = state.apps.get(command.app);
			if (!app || app.version === command.version) return 'conflict';
			app.previous = app.version;
			app.version = command.version;
			return 'ok';
		}
		case 'cordon': {
			const machine = state.machines.get(command.node);
			if (!machine) return 'conflict';
			machine.unschedulable = command.on;
			machine.draining = command.on && command.drain;
			return 'ok';
		}
	}
};
