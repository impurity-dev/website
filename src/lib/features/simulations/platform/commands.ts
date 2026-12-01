/** Operating the simulated cluster from the shell. */
import type { Command, Terminal } from '$lib/features/terminal/terminal';
import { CONTROLS, MACHINES, NODES, STORES } from './cluster';
import { INVARIANTS, type Invariant } from './safety';
import { SCENARIOS } from './scenarios';
import type { SimSession } from './session';
import { cpuUsed, instancesOf, NODE_CPU, readyOf } from './state';

const ok = (args: string[]) => ({ ok: true as const, args });
const fail = (error: string) => ({ ok: false as const, error });

const APPS = ['web', 'api', 'jobs'];
const KINDS = ['nodes', 'apps', 'instances'];
/** What can be refused when the control plane cannot commit anything. */
const NO_CONTROL = 'the control plane cannot commit right now (see status)';

/** Words each command takes, for completion hints. */
export const simWords = (session: SimSession): Record<string, () => readonly string[]> => {
	const nodes = () => [...NODES.map((n) => n.id), 'leader'];
	const targets = () => [...nodes(), ...session.cluster.truth.instances.keys()];
	return {
		get: () => KINDS,
		kill: targets,
		describe: targets,
		restart: () => NODES.map((n) => n.id),
		slow: nodes,
		partition: nodes,
		cordon: () => MACHINES,
		uncordon: () => MACHINES,
		drain: () => MACHINES,
		scale: () => APPS,
		deploy: () => APPS,
		rollback: () => APPS,
		scenario: () => SCENARIOS.map((s) => s.id)
	};
};

export const createSimCommands = (
	terminal: Terminal,
	session: SimSession,
	/** Bring the picture of the cluster into view. */
	reveal: () => void
): Record<string, Command> => {
	const print = (line: string) => terminal.print(line);
	const row = (...cells: [string | number, number][]) =>
		print(cells.map(([text, width]) => String(text).padEnd(width)).join(''));
	const done = () => {
		session.changed();
		reveal();
	};

	const isNode = (name: string) => name.toLowerCase() === 'leader' || !!session.resolve(name);

	/** A command that acts on one or more machines or processes. */
	const onNodes = (
		name: string,
		desc: string,
		act: (id: string) => boolean,
		said: (id: string) => string,
		already: string
	): Command => ({
		desc,
		parse: (args) => {
			if (!args.length) return fail(`usage: ${name} <node> ...   (see get nodes)`);
			const unknown = args.find((a) => !isNode(a));
			return unknown ? fail(`${name}: no such node: ${unknown} (see get nodes)`) : ok(args);
		},
		run: (args) => {
			for (const arg of args) {
				const id = session.resolve(arg);
				if (!id) terminal.error(`${name}: there is no store leader right now`);
				else if (act(id)) print(said(id));
				else terminal.error(`${name}: ${id} ${already}`);
			}
			done();
		}
	});

	const onApp = (name: string, args: string[], extra: number) =>
		APPS.includes(args[0]) && args.length <= extra + 1
			? ok(args)
			: fail(`usage: ${name} <${APPS.join('|')}>`);

	const nodeState = (id: string) => {
		const { cluster } = session;
		const status = cluster.status.get(id)!;
		const flags = [status.slow && 'slow', status.cut && 'partitioned'].filter(Boolean);
		const machine = cluster.truth.machines.get(id);
		const raft = cluster.raft.get(id);
		let state = status.up ? 'up' : 'down';
		if (raft && status.up) state = raft.role;
		if (machine) {
			state = machine.ready ? 'Ready' : 'NotReady';
			if (machine.unschedulable) state += machine.draining ? ',Draining' : ',Cordoned';
		}
		return [state, ...flags].join(', ');
	};

	const nodeDetail = (id: string) => {
		const { cluster } = session;
		const raft = cluster.raft.get(id);
		if (raft)
			return cluster.isUp(id)
				? `term ${raft.term}  commit ${raft.commitIndex}  log ${raft.lastIndex}`
				: '';
		if (cluster.truth.machines.has(id)) {
			return `cpu ${cpuUsed(cluster.truth, id)}/${NODE_CPU}  running ${cluster.agents.get(id)!.containers.size}`;
		}
		const held = (['scheduler', 'controllers'] as const).filter((l) => cluster.holder(l) === id);
		return id === 'ingress'
			? `${(cluster.metrics.success * 100).toFixed(0)}% of requests answered`
			: held.length
				? `leads ${held.join(', ')}`
				: 'standby';
	};

	const get = (kind: string) => {
		const { cluster } = session;
		if (kind === 'apps') {
			row(['APP', 8], ['READY', 9], ['VERSION', 9], ['MIN', 5], ['SCALING', 12]);
			for (const app of cluster.truth.apps.values()) {
				row(
					[app.name, 8],
					[`${readyOf(cluster.truth, app.name)}/${app.replicas}`, 9],
					[app.version, 9],
					[app.minAvailable, 5],
					[app.autoscale ? `auto ${app.autoscale.min}-${app.autoscale.max}` : 'fixed', 12]
				);
			}
		} else if (kind === 'instances') {
			row(['INSTANCE', 12], ['NODE', 9], ['PHASE', 11], ['READY', 7], ['RESTARTS', 9], ['VER', 4]);
			for (const i of [...cluster.truth.instances.values()].sort((a, b) =>
				a.name.localeCompare(b.name)
			)) {
				row(
					[i.name, 12],
					[i.node ?? '-', 9],
					[i.phase, 11],
					[i.ready ? 'yes' : 'no', 7],
					[i.restarts, 9],
					[i.version, 4]
				);
			}
		} else {
			row(['NODE', 10], ['STATE', 24], ['DETAIL', 20]);
			for (const { id } of NODES) row([id, 10], [nodeState(id), 24], [nodeDetail(id), 20]);
		}
	};

	return {
		get: {
			desc: 'list the cluster: get nodes|apps|instances',
			parse: ([kind = 'nodes', ...rest]) =>
				KINDS.includes(kind) && !rest.length ? ok([kind]) : fail('usage: get nodes|apps|instances'),
			run: ([kind]) => get(kind)
		},
		ps: { desc: 'every running instance', parse: ok, run: () => get('instances') },
		describe: {
			desc: 'one thing in detail: describe <name>',
			parse: ([name, ...rest]) => {
				if (!name || rest.length) return fail('usage: describe <node|instance>');
				return isNode(name) || session.cluster.truth.instances.has(name)
					? ok([name])
					: fail(`describe: nothing called ${name}`);
			},
			run: ([name]) => {
				const id = session.resolve(name);
				if (id) {
					print(`${id}: ${nodeState(id)}`);
					print(nodeDetail(id));
					for (const i of session.cluster.truth.instances.values()) {
						if (i.node === id) print(`  ${i.name}  ${i.phase}${i.ready ? ', ready' : ''}`);
					}
					return;
				}
				const i = session.cluster.truth.instances.get(name)!;
				print(`${i.name}: ${i.app} ${i.version} on ${i.node ?? 'no machine yet'}`);
				print(`${i.phase}, ${i.ready ? 'ready' : 'not ready'}, ${i.restarts} restarts`);
			}
		},
		status: {
			desc: 'how the cluster is doing',
			parse: ok,
			run: () => {
				const { cluster, quorum } = session;
				const m = cluster.metrics;
				const leader = cluster.leader;
				print(
					leader
						? `state store: ${leader.id} leads term ${leader.term}`
						: `state store: NO LEADER (${quorum.live}/${quorum.total} up, ${quorum.needed} needed); nothing can change`
				);
				print(
					`scheduler: ${cluster.holder('scheduler') ?? 'nobody'}   controllers: ${cluster.holder('controllers') ?? 'nobody'}`
				);
				print(`instances ${m.running}/${m.desired} ready, ${m.pending} pending`);
				print(
					`traffic ${m.throughput.toFixed(0)} req/s answered, ${(m.success * 100).toFixed(1)}% success`
				);
				const c = cluster.counters;
				print(
					`commits ${c.committed}  conflicts ${c.conflicts}  fenced ${c.fenced}  restarts ${c.restarts}`
				);
				for (const app of cluster.truth.apps.values()) {
					const crashing = instancesOf(cluster.truth, app.name).filter(
						(i) => i.phase === 'CrashLoop'
					);
					if (crashing.length) terminal.error(`${app.name}: ${crashing.length} in a crash loop`);
				}
			}
		},
		kill: {
			desc: 'break it: kill <node|leader|instance>',
			parse: (args) => {
				if (!args.length) return fail('usage: kill <node|leader|instance> ...');
				const unknown = args.find((a) => !isNode(a) && !session.cluster.truth.instances.has(a));
				return unknown ? fail(`kill: nothing called ${unknown}`) : ok(args);
			},
			run: (args) => {
				for (const arg of args) {
					if (!isNode(arg)) {
						if (session.cluster.hang(arg)) print(`${arg} hangs; its liveness check will find out`);
						else terminal.error(`kill: ${arg} is not running`);
						continue;
					}
					const id = session.resolve(arg);
					if (!id) terminal.error('kill: there is no store leader right now');
					else if (session.cluster.kill(id)) print(`${id} lost power`);
					else terminal.error(`kill: ${id} is already down`);
				}
				done();
			}
		},
		restart: onNodes(
			'restart',
			'power a node back on',
			(id) => session.cluster.restart(id),
			(id) => `${id} is starting`,
			'is already up'
		),
		slow: onNodes(
			'slow',
			'make a node late (again to undo)',
			(id) => session.cluster.setSlow(id, !session.cluster.status.get(id)!.slow),
			(id) => `${id} is ${session.cluster.status.get(id)!.slow ? 'now slow' : 'fast again'}`,
			'did not change'
		),
		partition: {
			desc: 'cut nodes off: partition node-1 cp-1',
			parse: (args) => {
				if (!args.length) return fail('usage: partition <node> ...');
				const unknown = args.find((a) => !isNode(a));
				return unknown ? fail(`partition: no such node: ${unknown}`) : ok(args);
			},
			run: (args) => {
				const side = args.flatMap((a) => session.resolve(a) ?? []);
				if (!side.length) return;
				session.cluster.partition(side);
				print(`cut off from the rest: ${side.join(', ')}`);
				done();
			}
		},
		heal: {
			desc: 'heal the network partition',
			parse: ok,
			run: () => {
				print(session.cluster.heal() ? 'partition healed' : 'there is no partition');
				session.changed();
			}
		},
		loss: {
			desc: 'drop messages: loss <0-40>',
			parse: ([arg]) =>
				/^\d{1,2}$/.test(arg ?? '') && Number(arg) <= 40 ? ok([arg]) : fail('usage: loss <0-40>'),
			run: ([arg]) => {
				session.cluster.loss = Number(arg) / 100;
				print(`dropping ${arg}% of messages`);
				done();
			}
		},
		load: {
			desc: 'traffic to web: load <0-200>',
			parse: ([arg]) =>
				/^\d{1,3}$/.test(arg ?? '') && Number(arg) <= 200 ? ok([arg]) : fail('usage: load <0-200>'),
			run: ([arg]) => {
				session.cluster.load.web = Number(arg);
				print(`web now receives ${arg} requests a second`);
				done();
			}
		},
		scale: {
			desc: 'scale <app> <replicas>',
			parse: (args) =>
				APPS.includes(args[0]) && /^\d{1,2}$/.test(args[1] ?? '') && Number(args[1]) <= 16
					? ok(args)
					: fail('usage: scale <app> <0-16>'),
			run: ([app, n]) => {
				if (!session.scale(app, Number(n))) return terminal.error(NO_CONTROL);
				print(`asked for ${n} of ${app}`);
				if (session.cluster.truth.apps.get(app)!.autoscale)
					print('(its autoscaler may change this)');
				reveal();
			}
		},
		deploy: {
			desc: 'roll out a release: deploy <app> [bad]',
			parse: (args) =>
				args[1] && args[1] !== 'bad' ? fail('usage: deploy <app> [bad]') : onApp('deploy', args, 1),
			run: ([app, bad]) => {
				const version = session.release(app, bad === 'bad');
				if (!version) return terminal.error(NO_CONTROL);
				print(`rolling out ${app} ${version}${bad ? ' (it will crash on start)' : ''}`);
				reveal();
			}
		},
		rollback: {
			desc: 'return to the last version: rollback <app>',
			parse: (args) => onApp('rollback', args, 0),
			run: ([app]) => {
				const version = session.rollback(app);
				if (!version) return terminal.error(`rollback: nothing to return ${app} to`);
				print(`rolling ${app} back to ${version}`);
				reveal();
			}
		},
		...Object.fromEntries(
			(
				[
					['cordon', 'place nothing new on a machine', true, false],
					['uncordon', 'let a machine take work again', false, false],
					['drain', 'empty a machine safely', true, true]
				] as const
			).map(([name, desc, on, empty]): [string, Command] => [
				name,
				{
					desc: `${desc}: ${name} <node>`,
					parse: ([node, ...rest]) =>
						MACHINES.includes(node) && !rest.length
							? ok([node])
							: fail(`usage: ${name} <node-1..5>`),
					run: ([node]) => {
						if (!session.cordon(node, on, empty)) return terminal.error(NO_CONTROL);
						print(`${name}: ${node}`);
						reveal();
					}
				}
			])
		),
		scenario: {
			desc: 'play a failure: scenario [name]',
			parse: ([arg, ...rest]) => {
				if (rest.length) return fail('usage: scenario [name]');
				return !arg || SCENARIOS.some((s) => s.id === arg)
					? ok(arg ? [arg] : [])
					: fail(`scenario: no such scenario: ${arg} (try 'scenario')`);
			},
			run: ([arg]) => {
				if (!arg) {
					for (const s of SCENARIOS) row([s.id, 22], [s.summary, 40]);
					return;
				}
				session.play(arg);
				print(session.scenario!.note);
				reveal();
			}
		},
		repair: {
			desc: 'undo every fault',
			parse: ok,
			run: () => {
				session.repair();
				print('everything powered on, network healed, machines uncordoned');
			}
		},
		events: {
			desc: 'what the cluster has been doing',
			parse: ok,
			run: () => {
				for (const e of session.cluster.events.slice(-14))
					print(`${(e.at / 1000).toFixed(1).padStart(7)}s  ${e.text}`);
			}
		},
		invariants: {
			desc: 'the safety properties, checked live',
			parse: ok,
			run: () => {
				const { safety } = session.cluster;
				for (const [key, text] of Object.entries(INVARIANTS)) {
					const broken = safety.broken.get(key as Invariant);
					if (broken) terminal.error(`BROKEN  ${text}: ${broken}`);
					else print(`holds   ${text}`);
				}
				print(
					`${safety.checked} checks so far, ${STORES.length} store replicas, ${CONTROLS.length} control hosts`
				);
			}
		}
	};
};
