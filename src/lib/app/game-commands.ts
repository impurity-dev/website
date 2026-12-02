/** The shell's words for the search, what it collects, and the last fight. */
import type { Command, Terminal } from '$lib/features/terminal';
import type { Blackout } from '$lib/features/blackout';
import type { CommandBus } from '$lib/core/messaging/command-bus';
import type { Commands, Replies } from './messages';
import { evidenceFor, REWARDS, rewardFor } from '$lib/features/rewards';
import { HUB_ID } from '$lib/content/locations';
import type { createCollection } from '$lib/features/rewards';
import { DISTRICTS } from '$lib/features/search';
import { ward as wardOf } from '$lib/features/topology';
import type { Hunt, HuntReply } from '$lib/features/search';

export type GameHost = {
	hunt: Hunt;
	collection: ReturnType<typeof createCollection>;
	blackout: Blackout;
	/** For asking the director to start and stop scenes, and the features to act. */
	commands: CommandBus<Commands, Replies>;
	/** The location the shell is in. */
	location: () => string;
	/** Bring the shell back to the hub without travelling: the search takes over from there. */
	toHub: () => void;
	ghost: () => boolean;
};

const ok = (args: string[]) => ({ ok: true as const, args });
const upTo = (name: string, max: number, usage: string) => (args: string[]) =>
	args.length > max ? { ok: false as const, error: `usage: ${usage}` } : ok(args);

export const createGameCommands = (terminal: Terminal, host: GameHost): Record<string, Command> => {
	const { hunt, collection, blackout, commands } = host;
	const say = ({ lines, error }: HuntReply) => {
		lines?.forEach((line) => terminal.print(line));
		if (error) terminal.error(error);
	};
	const here = () => {
		const { at, news } = hunt.snapshot();
		terminal.print(news);
		terminal.print(
			`you are in ${wardOf(at!).name}. streets: ${hunt.ways.map((id) => `walk ${id}`).join(', ')}`
		);
	};

	const walkTo = (to: string) => {
		const step = hunt.snapshot().step;
		say(commands.ask('search.walk', { to, unseen: host.ghost() }) ?? { error: 'walk: not now' });
		if (hunt.active && hunt.snapshot().step !== step) here();
	};

	/** The machine the city runs on: its commands, a hint, and a way past what is in the way. */
	const hubWords = (): Record<string, Command> => {
		const exec = (name: string, args: string[]) => {
			const reply = commands.ask('hub.exec', { name, args });
			if (!reply) return terminal.error(`${name}: not now`);
			reply.lines.forEach((line) => terminal.print(line));
			if (reply.error) terminal.error(reply.error);
			reply.said.forEach((line) => terminal.print(line));
		};
		const word = (name: string, desc: string, usage: string, max: number): Command => ({
			desc,
			parse: upTo(name, max, usage),
			run: (args) => exec(name, args)
		});
		return {
			mount: word(
				'mount',
				'attach a disk: mount [<device>] <directory>',
				'mount [<device>] <dir>',
				2
			),
			umount: word('umount', 'detach a disk: umount <directory>', 'umount <directory>', 1),
			lsblk: word('lsblk', 'list the disks and where they are mounted', 'lsblk', 0),
			systemctl: {
				desc: 'start, stop and ask about services: systemctl status|start|stop|restart <unit>',
				parse: (args) =>
					args.length === 2
						? ok(args)
						: { ok: false as const, error: 'usage: systemctl status|start|stop|restart <unit>' },
				run: (args) => exec('systemctl', args)
			},
			journalctl: {
				desc: 'read a service’s log: journalctl -u <unit>',
				parse: (args) =>
					args.length === 2 && args[0] === '-u'
						? ok(args)
						: { ok: false as const, error: 'usage: journalctl -u <unit>' },
				run: (args) => exec('journalctl', args)
			},
			ss: {
				desc: 'what is listening, and on which port: ss -tlnp',
				parse: (args) =>
					args.every((a) => a.startsWith('-')) && args.length <= 1
						? ok(args)
						: { ok: false as const, error: 'usage: ss -tlnp' },
				run: () => exec('ss', [])
			},
			curl: word('curl', 'knock on a port: curl <host:port>', 'curl <host:port>', 1),
			df: word('df', 'show what is mounted and how big', 'df', 0),
			hint: {
				desc: 'a little more help with what is in the way',
				parse: upTo('hint', 0, 'hint'),
				run: () =>
					(commands.ask('hub.hint', {})?.lines ?? ['hint: not now']).forEach((l) =>
						terminal.print(l)
					)
			},
			skip: {
				desc: 'have the machine fix what is in the way: skip puzzle',
				parse: (args) =>
					args.length === 1 && args[0] === 'puzzle'
						? ok(args)
						: { ok: false as const, error: 'usage: skip puzzle' },
				run: () =>
					(commands.ask('hub.skip', {})?.lines ?? ['skip: not now']).forEach((l) =>
						terminal.print(l)
					)
			}
		};
	};

	const serviced = (machine: string, on: boolean) => {
		const reply = commands.ask('city.cordon', { machine, on });
		if (!reply) terminal.error('cordon: not now');
		else if (reply.ok) terminal.print(`${reply.said}.`);
		else terminal.error(reply.said);
	};

	return {
		hunt: {
			desc: 'search the city for the building that holds a section: hunt [section]',
			parse: (args) =>
				args.length > 1 || (args[0] && !DISTRICTS.some((d) => d.realm === args[0]))
					? { ok: false, error: `usage: hunt [${DISTRICTS.map((d) => d.realm).join('|')}]` }
					: ok(args),
			run: ([realm]) => {
				if (!realm) {
					for (const d of DISTRICTS) {
						const got = collection.has(rewardFor(d.realm)!.id) ? '✓' : ' ';
						terminal.print(`${got} ${d.realm.padEnd(11)} ${d.name}`);
					}
					terminal.print("hunt <district> to search. 'cd <district>' goes straight there.");
					return;
				}
				host.toHub();
				if (!commands.dispatch('scene.search', { realm })) {
					terminal.error('hunt: not now');
					return;
				}
				here();
				terminal.print("move while it looks away. 'listen' finds the signal.");
			}
		},
		walk: {
			desc: 'walk to the next ward while searching: walk <ward>',
			parse: (args) => (args.length === 1 ? ok(args) : { ok: false, error: 'usage: walk <ward>' }),
			run: ([to]) => walkTo(to)
		},
		listen: {
			desc: 'while searching, hear which way the signal comes from',
			parse: upTo('listen', 0, 'listen'),
			run: () => say(commands.ask('search.listen', {}) ?? { error: 'listen: not now' })
		},
		take: {
			desc: 'take what this district holds for the last fight',
			parse: upTo('take', 0, 'take'),
			run: () => {
				const reward = commands.ask('rewards.take', { realm: host.location() })?.reward;
				if (!reward) {
					const known = rewardFor(host.location());
					terminal.error(
						known ? `take: you already have ${known.name}` : 'take: nothing to take here'
					);
					return;
				}
				terminal.print(`recovered ${reward.name}: ${reward.use}.`);
				evidenceFor(reward).forEach((line) => terminal.print(`  - ${line}`));
			}
		},
		inventory: {
			desc: 'what you have collected',
			parse: upTo('inventory', 0, 'inventory'),
			run: () => {
				for (const reward of REWARDS) {
					terminal.print(
						collection.has(reward.id)
							? `✓ ${reward.name.padEnd(20)} ${reward.use}`
							: `  ${'-'.repeat(20)} in /${reward.realm}`
					);
				}
			}
		},
		go: {
			desc: 'walk to the next ward along a street: go <ward>',
			parse: (args) => (args.length === 1 ? ok(args) : { ok: false, error: 'usage: go <ward>' }),
			run: ([ward]) => {
				// while searching, every street is walked under the eye
				if (hunt.active) return walkTo(ward);
				const reply = commands.ask('city.go', { ward });
				if (!reply) terminal.error('go: not now');
				else if (reply.moved) terminal.print(reply.said);
				else terminal.error(reply.said);
			}
		},
		look: {
			desc: 'look at a ward from where you stand, the west region too: look <ward>',
			parse: (args) => (args.length === 1 ? ok(args) : { ok: false, error: 'usage: look <ward>' }),
			run: ([ward]) => {
				const reply = commands.ask('city.look', { ward });
				if (!reply) terminal.error('look: not now');
				else if (reply.looked) terminal.print(reply.said);
				else terminal.error(reply.said);
			}
		},
		fail: {
			desc: 'break something to see the city cope: fail <machine|service|zone:a|bridge>',
			parse: (args) =>
				args.length === 1
					? ok(args)
					: { ok: false, error: 'usage: fail <machine|service|zone:a|bridge>' },
			run: ([target]) => {
				const reply = commands.ask('city.fail', { target });
				if (!reply) terminal.error('fail: not now');
				else if (reply.ok) terminal.print(`${reply.said}. 'repair' puts it right.`);
				else terminal.error(reply.said);
			}
		},
		...hubWords(),
		stop: {
			desc: 'stop where you are (a ride goes on to its end)',
			parse: upTo('stop', 0, 'stop'),
			run: () => terminal.print(commands.ask('city.stop', {})?.said ?? 'stop: not now')
		},
		run: {
			desc: 'break into a run, or run to a place: run [place]',
			parse: (args) => (args.length <= 1 ? ok(args) : { ok: false, error: 'usage: run [place]' }),
			run: ([to]) => {
				const reply = commands.ask('city.pace', { run: true, to });
				if (!reply) terminal.error('run: not now');
				else if (reply.ok) terminal.print(reply.said);
				else terminal.error(reply.said);
			}
		},
		enter: {
			desc: 'go in at the door you are standing at',
			parse: upTo('enter', 0, 'enter'),
			run: () => {
				const reply = commands.ask('city.enter', {});
				if (!reply) return terminal.error('enter: not now');
				if (!reply.ok || !reply.section) return terminal.error(reply.said);
				terminal.print(reply.said);
				// the same as typing it: history and the Watcher behave as if it were
				commands.dispatch('shell.run', { command: `cd ${reply.section}` });
			}
		},
		cordon: {
			desc: 'take a stateless machine out of service: cordon <machine>',
			parse: (args) =>
				args.length === 1 ? ok(args) : { ok: false, error: 'usage: cordon <machine>' },
			run: ([machine]) => serviced(machine, true)
		},
		uncordon: {
			desc: 'put a cordoned machine back in service: uncordon <machine>',
			parse: (args) =>
				args.length === 1 ? ok(args) : { ok: false, error: 'usage: uncordon <machine>' },
			run: ([machine]) => serviced(machine, false)
		},
		rebalance: {
			desc: 'move a slot of keys to another shard, or spread them evenly: rebalance [<slot> <shard>]',
			parse: (args) =>
				args.length === 0 || (args.length === 2 && args.every((a) => /^\d+$/.test(a)))
					? ok(args)
					: { ok: false, error: 'usage: rebalance [<slot> <shard>]' },
			run: (args) => {
				const [slot, to] = args.map(Number);
				const reply = commands.ask('city.rebalance', args.length ? { slot, to } : {});
				if (!reply) terminal.error('rebalance: not now');
				else if (reply.ok) terminal.print(`${reply.said}. 'slots' shows how far it has got.`);
				else terminal.error(reply.said);
			}
		},
		slots: {
			desc: 'which shard holds each slot of keys, and any move in progress',
			parse: upTo('slots', 0, 'slots'),
			run: () =>
				(commands.ask('city.report', { what: 'slots' })?.lines ?? []).forEach((l) =>
					terminal.print(l)
				)
		},
		top: {
			desc: 'what each machine is doing, busiest first',
			parse: upTo('top', 0, 'top'),
			run: () =>
				(commands.ask('city.report', { what: 'top' })?.lines ?? []).forEach((l) =>
					terminal.print(l)
				)
		},
		logs: {
			desc: "the city's own log: logs [machine]",
			parse: (args) =>
				args.length <= 1 ? ok(args) : { ok: false, error: 'usage: logs [machine]' },
			run: ([machine]) =>
				(commands.ask('city.report', { what: 'logs', machine })?.lines ?? []).forEach((l) =>
					terminal.print(l)
				)
		},
		trace: {
			desc: 'follow one request from the edge through the city and back',
			parse: upTo('trace', 0, 'trace'),
			run: () => {
				const first = commands.ask('city.trace', {});
				if (!first?.id) return first?.lines.forEach((l) => terminal.error(l));
				terminal.print(`following request ${first.id} ...`);
				let shown = 0;
				let polls = 0;
				const poll = () => {
					const now = commands.ask('city.trace', { id: first.id });
					if (!now) return;
					now.lines.slice(shown).forEach((l) => terminal.print(l));
					shown = now.lines.length;
					if (now.done) terminal.print(`done: ${shown} hops.`);
					else if (++polls < 40) setTimeout(poll, 250);
					else terminal.print('the request has not come back yet.');
				};
				setTimeout(poll, 250);
			}
		},
		jobs: {
			desc: 'the jobs the scheduler has placed, and where',
			parse: upTo('jobs', 0, 'jobs'),
			run: () =>
				(commands.ask('city.report', { what: 'jobs' })?.lines ?? []).forEach((l) =>
					terminal.print(l)
				)
		},
		repair: {
			desc: 'put every broken thing in the city right',
			parse: upTo('repair', 0, 'repair'),
			run: () => {
				commands.dispatch('city.repair', {});
				terminal.print('everything is repaired.');
			}
		},
		map: {
			desc: 'the city as a system: streets, zones and where you are: map [exit]',
			parse: (args) =>
				args.length > 1 || (args[0] && args[0] !== 'exit')
					? { ok: false, error: 'usage: map [exit]' }
					: ok(args),
			run: ([arg]) => {
				if (arg) commands.dispatch('map.close', {});
				else if (!commands.dispatch('map.open', {})) terminal.print('the map is already open.');
				else terminal.print("the map is open. 'map exit' closes it.");
			}
		},
		blackout: {
			desc: 'the last fight: blackout [exit]',
			parse: (args) =>
				args.length > 1 || (args[0] && args[0] !== 'exit')
					? { ok: false, error: 'usage: blackout [exit]' }
					: ok(args),
			run: ([arg]) => {
				if (arg) {
					if (blackout.open) commands.dispatch('scene.leave', {});
					terminal.print('you step back from the fight.');
					return;
				}
				if (!commands.dispatch('scene.blackout', { held: collection.held() })) {
					terminal.error('blackout: not now');
					return;
				}
				const missing = blackout.missing.length;
				terminal.print(
					missing
						? `entering the blackout without ${missing} of ${REWARDS.length} rewards. ('blackout exit' leaves)`
						: "entering the blackout fully equipped. ('blackout exit' leaves)"
				);
				if (host.location() !== HUB_ID) terminal.print('your place is kept while you fight.');
			}
		}
	};
};
