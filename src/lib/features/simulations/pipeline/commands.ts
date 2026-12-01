/** Operating the simulated pipeline from the shell. */
import type { Command, Terminal } from '$lib/features/terminal/terminal';
import { ENTITIES } from './graph';
import { REGIONS, SLOTS, type Region } from './model';
import { INVARIANTS, type Invariant } from './safety';
import { SCENARIOS } from './scenarios';
import type { PipelineSession } from './session';
import { consumersOf, NODES, regionOf } from './system';
import { describeNode, traceStages, latestTrace } from './view';

const ok = (args: string[]) => ({ ok: true as const, args });
const fail = (error: string) => ({ ok: false as const, error });

const KINDS = ['nodes', 'partitions', 'groups'];
const SAFEGUARDS = ['idempotency', 'ordering'] as const;

/** Words each command takes, for completion hints. */
export const pipelineWords = (): Record<string, () => readonly string[]> => {
	const nodes = () => NODES.map((n) => n.id);
	return {
		get: () => KINDS,
		kill: nodes,
		restart: nodes,
		slow: nodes,
		describe: nodes,
		graph: () => ENTITIES,
		safeguard: () => SAFEGUARDS,
		scenario: () => SCENARIOS.map((s) => s.id)
	};
};

export const createPipelineCommands = (
	terminal: Terminal,
	session: PipelineSession,
	/** Bring the picture of the pipeline into view. */
	reveal: () => void
): Record<string, Command> => {
	const print = (line: string) => terminal.print(line);
	const row = (...cells: [string | number, number][]) =>
		print(cells.map(([text, width]) => String(text).padEnd(width)).join(''));
	const done = () => {
		session.changed();
		reveal();
	};
	const simple = (desc: string, run: () => void): Command => ({
		desc,
		parse: (args) => (args.length ? fail('this command takes no arguments') : ok(args)),
		run
	});

	const onNodes = (
		name: string,
		desc: string,
		act: (id: string) => boolean,
		said: (id: string) => string
	): Command => ({
		desc,
		parse: (args) => {
			if (!args.length) return fail(`usage: ${name} <node> ...   (see get nodes)`);
			const unknown = args.find((a) => !session.resolve(a));
			return unknown ? fail(`${name}: no such node: ${unknown} (see get nodes)`) : ok(args);
		},
		run: (args) => {
			for (const arg of args) {
				const id = session.resolve(arg)!;
				if (act(id)) print(said(id));
				else terminal.error(`${name}: nothing to do for ${id}`);
			}
			done();
		}
	});

	/** A command that sets one of the network or workload dials. */
	const dial = (
		name: string,
		desc: string,
		max: number,
		set: (value: number) => string
	): Command => ({
		desc: `${desc}: ${name} <0-${max}>`,
		parse: ([arg, ...rest]) =>
			/^\d+$/.test(arg ?? '') && Number(arg) <= max && !rest.length
				? ok([arg])
				: fail(`usage: ${name} <0-${max}>`),
		run: ([arg]) => {
			print(set(Number(arg)));
			done();
		}
	});

	const get = (kind: string) => {
		const { pipeline } = session;
		if (kind === 'partitions') {
			row(['PARTITION', 16], ['LEADER', 11], ['EPOCH', 7], ['IN SYNC', 9], ['COMMITTED', 10]);
			for (const region of REGIONS) {
				for (const slot of SLOTS) {
					const p = pipeline.partitions[region].get(slot)!;
					row(
						[`${region}/${slot}`, 16],
						[p.leader ?? 'OFFLINE', 11],
						[p.epoch, 7],
						[`${p.inSync.size}/3`, 9],
						[pipeline.committedEnd(region, slot), 10]
					);
				}
			}
		} else if (kind === 'groups') {
			for (const region of REGIONS) {
				print(`${region}: generation ${pipeline.groups[region].generation}`);
				for (const id of consumersOf(region)) {
					const owned = SLOTS.filter((s) => pipeline.groups[region].owners.get(s) === id);
					print(`  ${id.padEnd(13)} ${owned.join(' ') || '(nothing)'}`);
				}
				print(
					`  lag ${pipeline.lag(region)}, mirror behind ${pipeline.mirrorLag(region)}, dead letters ${pipeline.deadLetters[region].length}`
				);
			}
		} else {
			row(['NODE', 14], ['REGION', 8], ['STATE', 8]);
			for (const { id } of NODES) {
				const status = pipeline.status.get(id)!;
				row([id, 14], [regionOf(id), 8], [status.up ? (status.slow ? 'slow' : 'up') : 'down', 8]);
			}
		}
	};

	return {
		get: {
			desc: 'list the pipeline: get nodes|partitions|groups',
			parse: ([kind = 'nodes', ...rest]) =>
				KINDS.includes(kind) && !rest.length
					? ok([kind])
					: fail('usage: get nodes|partitions|groups'),
			run: ([kind = 'nodes']) => get(kind)
		},
		topics: simple('partitions, leaders and in-sync replicas', () => get('partitions')),
		describe: {
			desc: 'one node in detail: describe <node>',
			parse: ([name, ...rest]) =>
				name && !rest.length && session.resolve(name)
					? ok([name])
					: fail('usage: describe <node>   (see get nodes)'),
			run: ([name]) => {
				const id = session.resolve(name)!;
				print(id);
				for (const [key, value] of describeNode(session.pipeline, id))
					print(`  ${key.padEnd(22)} ${value}`);
			}
		},
		status: simple('how the pipeline is doing', () => {
			const { pipeline } = session;
			const m = pipeline.metrics;
			const symptoms = pipeline.symptoms();
			print(symptoms.length ? `DEGRADED: ${symptoms.join(', ')}` : 'healthy');
			print(`in ${m.produced.toFixed(0)}/s, applied ${m.applied.toFixed(0)}/s across both regions`);
			print(
				`visible at home: p50 ${m.local.p50}ms  p95 ${m.local.p95}ms  p99 ${m.local.p99}ms; other region p99 ${m.remote.p99}ms`
			);
			print(
				`SLO ${(m.sli * 100).toFixed(1)}% within 1.5s (target 99%), burning budget at ${m.burn.toFixed(1)}x`
			);
			print(
				`regions ${pipeline.partitioned ? 'SPLIT' : 'connected'}, graphs differ on ${pipeline.diverged.length} facts`
			);
			const c = pipeline.counters;
			print(
				`duplicates refused ${c.brokerDuplicates} at brokers, ${c.sinkDuplicates} at graphs; stale writes ignored ${c.staleIgnored}`
			);
		}),
		kill: onNodes(
			'kill',
			'crash a node: kill <node>',
			(id) => session.pipeline.kill(id),
			(id) => `${id} crashed`
		),
		restart: onNodes(
			'restart',
			'start a node, or bounce a running consumer',
			(id) =>
				session.pipeline.restart(id) ||
				(id.startsWith('consumer') && session.pipeline.restartConsumer(id)),
			(id) => `${id} restarted`
		),
		slow: onNodes(
			'slow',
			'make a node late (again to undo)',
			(id) => session.pipeline.setSlow(id, !session.pipeline.status.get(id)!.slow),
			(id) => `${id} is ${session.pipeline.status.get(id)!.slow ? 'now slow' : 'fast again'}`
		),
		partition: {
			desc: 'cut the link between the regions',
			parse: (args) =>
				!args.length || (args.length === 1 && args[0] === 'regions')
					? ok(args)
					: fail('usage: partition   (splits east from west)'),
			run: () => {
				print(
					session.pipeline.partition(true) ? 'regions split: both stay writable' : 'already split'
				);
				done();
			}
		},
		heal: simple('restore the link between the regions', () => {
			print(session.pipeline.partition(false) ? 'link restored' : 'the link is not cut');
			done();
		}),
		loss: dial('loss', 'drop messages, percent', 40, (v) => {
			session.pipeline.loss = v / 100;
			return `dropping ${v}% of messages`;
		}),
		duplicate: dial('duplicate', 'deliver messages twice, percent', 50, (v) => {
			session.pipeline.duplication = v / 100;
			return `delivering ${v}% of messages twice`;
		}),
		latency: dial('latency', 'extra milliseconds on every hop', 800, (v) => {
			session.pipeline.delay = v;
			return `every hop inside a region now takes ${v}ms longer`;
		}),
		rate: dial('rate', 'events a second per service', 25, (v) => {
			session.pipeline.rate = v;
			return `each service now emits ${v} events a second`;
		}),
		poison: dial('poison', 'percent of events consumers cannot parse', 20, (v) => {
			if (v) session.pipeline.fixed = false;
			session.pipeline.poisoning = v / 100;
			return `${v}% of new events are malformed`;
		}),
		replay: simple('deploy fixed consumers and replay dead letters', () => {
			print(`replayed ${session.pipeline.replay()} dead-lettered events`);
			done();
		}),
		rebuild: simple('rebuild both graphs from the log', () => {
			if (session.pipeline.rebuild()) print('both graphs rebuilt from the committed log');
			else terminal.error('rebuild: a partition is offline, so the log cannot be read in full');
			done();
		}),
		safeguard: {
			desc: 'switch a protection: safeguard <idempotency|ordering> <on|off>',
			parse: (args) =>
				args.length === 2 &&
				(SAFEGUARDS as readonly string[]).includes(args[0]) &&
				['on', 'off'].includes(args[1])
					? ok(args)
					: fail('usage: safeguard <idempotency|ordering> <on|off>'),
			run: ([name, state]) => {
				session.pipeline.setSafeguard(name as (typeof SAFEGUARDS)[number], state === 'on');
				print(`${name} is ${state}`);
				done();
			}
		},
		trace: simple('follow one recent event through every hop', () => {
			const trace = latestTrace(session.pipeline);
			if (!trace) return terminal.error('trace: no event has finished the trip yet');
			print(`${trace.id} about ${trace.entity}, born in ${trace.origin}`);
			for (const s of traceStages(trace)) {
				print(
					`  ${s.label.padEnd(26)} +${String(Math.round(s.from)).padStart(5)}ms  ${Math.round(s.to - s.from)}ms`
				);
			}
		}),
		graph: {
			desc: 'what a failure would reach: graph <entity> [east|west]',
			parse: ([entity, region = 'east', ...rest]) =>
				(ENTITIES as readonly string[]).includes(entity) &&
				(REGIONS as readonly string[]).includes(region) &&
				!rest.length
					? ok([entity, region])
					: fail(`usage: graph <${ENTITIES.join('|')}> [east|west]`),
			run: ([entity, region = 'east']) => {
				const replica = session.pipeline.graphs[region as Region];
				print(
					`${entity} in ${region}: ${replica.status(entity)}, ${replica.alerts.get(entity) ?? 0} alerts`
				);
				const radius = replica.blastRadius(entity);
				print(`blast radius: ${radius.join(', ') || 'nothing depends on it'}`);
			}
		},
		diff: simple('where the two regions disagree', () => {
			const differ = session.pipeline.diverged;
			if (!differ.length) return print('the regions hold the same graph');
			print(`${differ.length} facts differ:`);
			for (const fact of differ.slice(0, 12)) print(`  ${fact}`);
		}),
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
					for (const s of SCENARIOS) row([s.id, 22], [s.summary, 44]);
					return;
				}
				session.play(arg);
				print(session.scenario!.note);
				reveal();
			}
		},
		repair: simple('undo every fault', () => {
			session.repair();
			print('everything restarted, link restored, safeguards on');
		}),
		events: simple('what the pipeline has been doing', () => {
			for (const e of session.pipeline.events.slice(-14))
				print(`${(e.at / 1000).toFixed(1).padStart(7)}s  ${e.text}`);
		}),
		invariants: simple('the promises, checked live', () => {
			const { safety } = session.pipeline;
			for (const [key, text] of Object.entries(INVARIANTS)) {
				const broken = safety.broken.get(key as Invariant);
				if (broken) terminal.error(`BROKEN  ${text}: ${broken}`);
				else print(`holds   ${text}`);
			}
			print(`${safety.checked} checks so far`);
		})
	};
};
