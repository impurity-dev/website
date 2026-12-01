/** The shell's words for the search, what it collects, and the last fight. */
import type { Command, Terminal } from '$lib/features/terminal';
import type { Blackout } from '$lib/features/blackout';
import type { CommandBus } from '$lib/core/messaging/command-bus';
import type { Commands, Replies } from './messages';
import { evidenceFor, REWARDS, rewardFor } from '$lib/features/rewards';
import { HUB_ID } from '$lib/content/locations';
import type { createCollection } from '$lib/features/rewards';
import { DISTRICTS, LANDMARK_NAMES } from '$lib/features/search';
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
		const fork = hunt.fork!;
		terminal.print(fork.clue);
		for (const way of fork.ways)
			terminal.print(`  walk ${way.side.padEnd(6)} past ${LANDMARK_NAMES[way.landmark]}`);
	};

	return {
		hunt: {
			desc: "search for a district's door: hunt [district]",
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
			desc: 'take a way while searching: walk <left|ahead|right>',
			parse: (args) =>
				args.length === 1 ? ok(args) : { ok: false, error: 'usage: walk <left|ahead|right>' },
			run: ([side]) => {
				const step = hunt.snapshot().step;
				say(
					commands.ask('search.walk', { side, unseen: host.ghost() }) ?? {
						error: 'walk: not now'
					}
				);
				if (hunt.active && hunt.snapshot().step !== step) here();
			}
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
