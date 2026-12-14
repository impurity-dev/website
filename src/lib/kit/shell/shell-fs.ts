/**
 * The commands that explore the system. Each one reads the file system and, where it makes
 * sense, makes the world answer: what you list lights up, what you read opens, and a
 * process you kill is a drone falling out of the sky.
 */
import {
	childPath,
	FS,
	glob,
	isHidden,
	lookup,
	parentPath,
	realmOf,
	resolvePath,
	sectionPath,
	walk,
	type FsDir,
	type FsNode
} from '#lib/content/fs';
import { getLocation, HUB_ID, locationPath } from '#lib/content/locations';
import type { Command, Terminal } from './terminal';
import type { NavigationState } from './commands';
import { denied, GRANT, NOT_GRANTED, notInSudoers, elevate, type Learnable } from './sudo';

/** What the shell can see of, and do to, the running system and the world around it. */
export type SystemHost = {
	/** Take the view to a directory in the current place, opening a file if one is read. */
	show: (dir: string, file?: string) => void;
	/** Make whatever stands for these paths light up. */
	ping: (paths: string[]) => void;
	/** Files of the place the visitor is in have been read. */
	read?: (paths: string[]) => void;
	/** Processes of the world's own that are running now: what `ps` lists first. */
	processes?: () => readonly { pid: number; name: string; state: string }[];
	/** Seconds each drone has left on the ground (0 = flying). */
	drones: () => readonly number[];
	/** Take drone `i` down; false if it already is. */
	killDrone: (i: number) => boolean;
	/** Seconds each service has left down (0 = serving), in destination order. */
	services: () => readonly number[];
	killService: (i: number) => boolean;
	/** What the services are called, in the same order. */
	serviceNames: readonly string[];
	/** Seconds until a stopped drone or service is back. */
	restartSeconds: { drone: number; service: number };
	/** What the Watcher is doing, in a word. */
	watching: () => string;
	/** Something loud happened: the Watcher may come to look. */
	provoke: () => void;
	/** Whether sudo has been granted yet (FOUR NINES' counter, in the opening). None: it always has. */
	sudoer?: () => boolean;
	/** Whether a command the street's stall or bar teaches is known yet. None: all are. */
	knows?: (name: Learnable) => boolean;
	open: (href: string) => void;
	/** Show the terminal's log, or fold it away; the prompt always stays. */
	log?: (shown: boolean) => void;
	history: () => readonly string[];
	/**
	 * Ways out of this terminal into the other version, by `cd ~/resume` (the plain page) and
	 * `cd ~/hack` (the interactive one). Each asks first. A way that is missing is the version
	 * you are already in.
	 */
	leave?: Partial<Record<Exit, () => void>>;
	/**
	 * Whether a path may not be read yet (the owner's home, until the opening is over): the
	 * shell says so as Linux does, `Permission denied`. None: everything may be read.
	 */
	denied?: (path: string) => boolean;
	/**
	 * The machine the city runs on has paths of its own (`/etc`, `/mnt`, `/dev`, `/var`), apart
	 * from the résumé's: `ls` and `cat` ask it about those.
	 */
	hub?: {
		owns: (path: string) => boolean;
		exec: (
			name: 'ls' | 'cat',
			path: string,
			long?: boolean
		) => { lines: string[]; error?: string; said: string[] } | undefined;
	};
};

/** The two versions, as places `cd` can go from home. */
export type Exit = 'resume' | 'hack';
const EXIT_PATH = /^~\/(resume|hack)\/?$/;
const exitOf = (arg: string | undefined) => EXIT_PATH.exec(arg ?? '')?.[1] as Exit | undefined;

export const WATCHER_PID = 1;
export const DRONE_PID = 101;
export const SERVICE_PID = 201;
/** Your own processes: the shell you type in, the glove, the command running. */
export const OWN_PID = 7001;
/** Most lines `grep` prints. */
const GREP_LIMIT = 24;

const ok = (args: string[]) => ({ ok: true as const, args });
const fail = (error: string) => ({ ok: false as const, error });

/** Split `-a` style flags from the rest. */
const flags = (args: string[]) => ({
	flags: args.filter((a) => a.startsWith('-')).join(''),
	rest: args.filter((a) => !a.startsWith('-'))
});

export const createFsCommands = (
	terminal: Terminal,
	navigate: (move: { from: string; to: string }) => void,
	state: NavigationState,
	host: SystemHost,
	root: FsDir = FS
): Record<string, Command> => {
	const at = (input: string) => resolvePath(state.dir, input);
	const find = (path: string) => lookup(path, root);
	/** The paths an argument names: itself, or whatever its stars match. */
	const expand = (input: string) => (input.includes('*') ? glob(at(input), root) : [at(input)]);

	/** `name/` for directories, with anything worth knowing beside it. */
	const entry = (node: FsNode, path: string) => {
		const name = node.kind === 'dir' ? `${node.name}/` : node.name;
		if (node.kind !== 'dir' || !node.note) return name;
		const here = path === sectionPath(state.cwd) ? ' <' : '';
		return `${name.padEnd(24)} ${node.note}${here}`;
	};

	/** Where `cd` would go: the path it names (no section by its bare name: full paths, owner 2026-12-05), or home. */
	const destination = (input: string | undefined) => at(input ?? '~');

	/** Whether `path` may not be read yet. */
	const shut = (path: string) => host.denied?.(path) ?? false;
	/** What is under `path` to walk, leaving out what may not be read (and saying so). */
	const walkable = (from: string, all: boolean, said: (path: string) => void) => {
		const out = walk(from, all, root).filter(({ path }) => !shut(path));
		const closed = walk(from, true, root).find(
			({ path }) => shut(path) && !shut(parentPath(path))
		);
		if (closed) said(closed.path);
		return out;
	};

	const MAN: Record<string, string[]> = {
		ghost: [
			'ghost',
			'Walk unseen: the Watcher in the Rain cannot challenge you or cost you signal while it is on.',
			'Type it again to come back. Nothing in the site is behind it either way; you only miss',
			'the hunt.'
		],
		mount: [
			'mount [<device>] <directory>',
			'Attach a disk to a directory, so that its files appear there. With one argument,',
			'/etc/fstab says which disk belongs to that directory. With none, lists what is mounted.',
			'lsblk shows the disks and where each is mounted; umount detaches one again.'
		],
		umount: [
			'umount <directory>',
			'Detach what is mounted on a directory. The disk is not harmed.'
		],
		lsblk: [
			'lsblk',
			'List the disks (block devices) and the directory each is mounted on, if any.'
		],
		chmod: [
			'chmod <mode> <file>',
			'Set who may read, write and run a file. The mode is three digits: owner, group, everyone.',
			'Each digit adds 4 (read), 2 (write) and 1 (run). 600 means only the owner may read and write.',
			'ls -l shows the mode as -rw-------.'
		],
		ssh: [
			'ssh [-i <key>] <host>',
			'Log in to another machine with a private key. ssh ignores a key that others can read:',
			'a private key must be readable by its owner alone.'
		],
		replay: [
			'replay <log> [--from <offset>]',
			'Bring an index up to date by reading its log from where the index stopped, in order.',
			'An index is a view of the log: replaying it again, from anywhere, gives the same view.'
		],
		systemctl: [
			'systemctl status|start|stop|restart <unit>',
			'Services are units. status says how one is doing and why; start runs it.',
			'A unit that Requires another cannot start until that one is running.',
			'journalctl -u <unit> reads its log.'
		],
		journalctl: ['journalctl -u <unit>', 'Read what a service has written about itself.'],
		ss: [
			'ss -tlnp',
			'List what is listening for connections, on which port, and which program.'
		],
		curl: [
			'curl <host:port>',
			'Knock on a port and read the answer. Connection refused means nothing listens there.'
		],
		df: ['df', 'Show what is mounted, and how big each filesystem is.'],
		hint: [
			'hint',
			'When something is in the way, the crew says what is wrong. hint says a little more each time you ask,',
			'until it says what to type. skip puzzle has the machine fix it for you.'
		],
		skip: ['skip puzzle', 'Have the machine fix what is in the way. The way opens at once.'],
		ls: [
			'ls [-a] [path]',
			'List what is there. -a includes hidden files.',
			'In the world: what you list lights up.'
		],
		cd: [
			'cd <path>',
			"Move. '..' goes up, '~' or '/' goes back to the cluster.",
			'cd ~/resume leaves for the plain résumé page; on that page, cd ~/hack comes back here.',
			'Each asks first (y/N).',
			'In the world: you travel there.'
		],
		cat: [
			'cat <file> ...',
			'Read files. Stars work: cat */highlights.log',
			'In the world: the record opens.'
		],
		tree: ['tree [-a] [path]', 'Draw everything underneath.'],
		find: [
			'find <name>',
			'Search names, hidden ones too, everywhere.',
			'In the world: matches nearby light up.'
		],
		grep: [
			'grep <text> [path]',
			'Search inside every file under a path.',
			'In the world: matches nearby light up.'
		],
		ps: [
			'ps   sudo ps aux',
			'List what is running. Without sudo, only your own; sudo ps aux shows everything,',
			'including what is hunting you.'
		],
		sudo: [
			'sudo <command>',
			"Run a command as root. A just-in-time grant from FOUR NINES' counter, carried in the glove.",
			`Scope: ${GRANT.scope.join(', ')}. After pkill the window closes, and re-authenticates.`
		],
		pkill: [
			'sudo pkill <name>',
			'Stop every process of a name at once: sudo pkill husk. The grant needs a moment after.'
		],
		pstree: [
			'pstree',
			'What is running, as the tree of what started it. Learned over a bowl of noodles.'
		],
		kill: [
			'sudo kill <pid | name>',
			'Stop a process (it needs sudo). Drones and services restart after a while.',
			'When the city has made processes of its people: sudo kill <pid>, or sudo pkill husk.',
			'In the world: a drone falls, or a service goes dark and traffic reroutes.',
			'A gate still opens while its service is down. The Watcher in the Rain notices.'
		],
		open: ['open <file.url>', 'Follow a link out of the system.'],
		fail: [
			'fail <machine|service|zone:a|bridge>',
			'Break something in the city and watch it cope. repair puts everything right.',
			'The city is a model, and says where it simplifies: the log is one consensus group with',
			'three logical partitions (real ones have their own leaders); the work a job does is a',
			'delay (what is real is placing it, fencing it and surviving the loss of its machine).'
		],
		cordon: [
			'cordon <machine>   uncordon <machine>',
			'Take a stateless machine (ingress, registry, gateway, platform) out of service and put it',
			'back. Its callers are told it is unavailable and try another. Refused for a machine that',
			'holds state or votes in a quorum, and for the last instance of a service still serving.'
		],
		rebalance: [
			'rebalance [<slot> <shard>]',
			'Keys fall into 12 slots; slots live on shards. With a slot and a shard, that slot moves:',
			'its shard stops taking writes to it, hands what it holds to the other shard (with the ids',
			'of the writes it took, so a repeat is taken once), then lets go. Callers are told "moved,',
			'try there". With nothing after it, slots are spread evenly, one move at a time.',
			'Simplified: one move at a time, and slots never split. Real systems split ranges too.'
		],
		use: [
			'use <thing>',
			'Work a thing in the arcade: the change machine gives a token, the claw grabs (a token a go), the',
			'booth takes your photo, the jukebox plays the next track (use jukebox <n> picks one), the bell rings.'
		],
		play: [
			'play <game>',
			"Play one of the arcade's cabinets, standing at it. Free tonight: no token needed."
		],
		inv: [
			'inv',
			'What you carry (in the arcade: tokens, prizes, a photo strip). Same as inventory.'
		],
		exit: [
			'exit',
			'Inside the arcade: back out through the doors to the street, from wherever you stand. Also leave.'
		],
		resume: [
			'resume',
			'Leave this terminal for the plain résumé page. It asks first: y or yes goes, anything else stays.',
			'On that page the same terminal has `hack`, which asks the same before coming back here.'
		],
		top: [
			'top',
			'Every machine, busiest first: its state (ok, slow, cordoned, unheard, DOWN), the messages a second it',
			'is taking, whether it leads its group, and the job it is making. The pods show the same in the city.',
			'Learned over an espresso on the street: there, what is running, busiest first.'
		],
		logs: [
			'logs [machine]',
			"The city's own log: faults, recoveries, elections and failovers. With a machine, only what names it."
		],
		trace: [
			'trace',
			'Follow one request from the edge through the services to the data and back, hop by hop, with the',
			'time of each. It is a real request, made for the purpose, and takes the path any other would.'
		],
		slots: ['slots', 'Which shard holds each slot of keys, and any move in progress.'],
		jobs: [
			'jobs',
			'The jobs the scheduler has placed. A node agent beside every machine sends heartbeats; the',
			'control plane marks a silent one NotReady and places each job, under a new epoch each',
			'time, on the least busy Ready worker. A machine that lost a job and finishes it is fenced.'
		]
	};

	/** Ask the machine the city runs on about one of its own paths. */
	const machine = (name: 'ls' | 'cat', path: string, long = false) => {
		const reply = host.hub?.exec(name, path, long);
		if (!reply) return terminal.error(`${name}: not now`);
		reply.lines.forEach((line) => terminal.print(line));
		if (reply.error) terminal.error(reply.error);
		reply.said.forEach((line) => terminal.print(line));
	};

	/** Whether the command now running was asked for with sudo. */
	let asRoot = false;
	/** Whether sudo may be used here and now. */
	const sudoer = () => host.sudoer?.() ?? true;

	/** Every process the shell can see: yours, the world's, the Watcher's drones, the city's services. */
	const everything = () => [
		{ pid: WATCHER_PID, name: 'watcher', state: host.watching(), parent: '?' },
		...(host.processes?.() ?? []).map((p) => ({ ...p, parent: '?' })),
		...host.drones().map((down, i) => ({
			pid: DRONE_PID + i,
			name: `drone.${i}`,
			state: down > 0 ? `down, restarts in ${Math.ceil(down)}s` : 'flying',
			parent: 'watcher'
		})),
		...host.services().map((down, i) => ({
			pid: SERVICE_PID + i,
			name: `svc.${host.serviceNames[i]}`,
			state: down > 0 ? `down, restarts in ${Math.ceil(down)}s` : 'serving',
			parent: 'cluster'
		}))
	];

	/** Your own processes: the shell, the glove once it holds the grant, and what is running now. */
	const yours = (running: string) => [
		{ pid: OWN_PID, name: 'bash', state: 'you' },
		...(sudoer() ? [{ pid: OWN_PID + 1, name: 'glove.sudo', state: 'armed' }] : []),
		{ pid: OWN_PID + 2, name: running, state: 'running' }
	];

	/** A command the street teaches, not learned yet: as a shell says of one it has never heard of. */
	const unknown = (name: Learnable) => {
		if (host.knows?.(name) ?? true) return false;
		terminal.error(`${name}: command not found`);
		terminal.print(
			name === 'top' ? '(the espresso bar is open: drink)' : '(the noodle stall is open: eat)'
		);
		return true;
	};

	/** `pkill`/`killall`: every drone or service whose name holds the pattern; the Watcher never. */
	const killByName = (name: string, pattern: string) => {
		if (!asRoot) {
			const { error, hint } = denied(name, pattern);
			terminal.error(error);
			terminal.print(hint);
			return;
		}
		if ('watcher'.includes(pattern)) {
			terminal.error(notInSudoers('watcher'));
			host.provoke();
			return;
		}
		const drones = host.drones().flatMap((_, i) => (`drone.${i}`.includes(pattern) ? [i] : []));
		const services = host.serviceNames.flatMap((id, i) =>
			`svc.${id}`.includes(pattern) ? [i] : []
		);
		const killed = [
			...drones.filter((i) => host.killDrone(i)).map((i) => `drone.${i}`),
			...services.filter((i) => host.killService(i)).map((i) => `svc.${host.serviceNames[i]}`)
		];
		if (!killed.length) {
			terminal.error(`${name}: ${pattern}: no process found`);
			return;
		}
		terminal.print(
			`${name}: ${killed.length} terminated: ${killed.join(', ')}. they restart on their own.`
		);
		host.provoke();
	};

	const commands: Record<string, Command> = {
		sudo: {
			desc: 'run a command as root: sudo <command>',
			parse: (args) => {
				const { name } = elevate(['sudo', ...args].join(' '));
				if (!name) return fail('usage: sudo <command>');
				if (!Object.hasOwn(commands, name) || name === 'sudo')
					return fail(`sudo: ${name}: command not found`);
				return ok(args);
			},
			run: (args) => {
				if (!sudoer()) {
					terminal.error(NOT_GRANTED.error);
					terminal.print(NOT_GRANTED.hint);
					return;
				}
				const { name, args: rest } = elevate(['sudo', ...args].join(' '));
				const command = commands[name];
				const parsed = command.parse(rest);
				if (!parsed.ok) return terminal.error(parsed.error);
				asRoot = true;
				try {
					command.run(rest);
				} finally {
					asRoot = false;
				}
			}
		},
		pwd: {
			desc: 'print where you are',
			parse: ok,
			run: () => terminal.print(state.dir)
		},
		ls: {
			desc: 'list: ls [-a] [path]',
			parse: (args) => {
				const { rest } = flags(args);
				if (rest.length > 1) return fail('ls: one path at a time');
				if (rest[0] && host.hub?.owns(rest[0])) return ok(args);
				if (rest[0] && !find(at(rest[0])))
					return fail(`ls: ${rest[0]}: no such file or directory`);
				const path = rest[0] ? at(rest[0]) : state.dir;
				if (shut(path))
					return fail(
						`ls: cannot open directory '${rest[0] ?? path}': Permission denied`
					);
				return ok(args);
			},
			run: (args) => {
				const { flags: f, rest } = flags(args);
				if (rest[0] && host.hub?.owns(rest[0]))
					return machine('ls', rest[0], f.includes('l'));
				const path = rest[0] ? at(rest[0]) : state.dir;
				const node = find(path)!;
				if (node.kind === 'file') {
					terminal.print(node.name);
					return;
				}
				const shown = node.children.filter((c) => f.includes('a') || !isHidden(c.name));
				for (const child of shown)
					terminal.print(entry(child, childPath(path, child.name)));
				if (!shown.length) terminal.print('(empty)');
				host.ping(shown.map((c) => childPath(path, c.name)));
			}
		},
		cd: {
			desc: 'travel: cd <path> | cd ..',
			parse: (args) => {
				if (args.length > 1) return fail('cd: too many arguments');
				const way = exitOf(args[0]);
				if (way)
					return host.leave?.[way]
						? ok(args)
						: fail(
								way === 'hack'
									? 'cd: ~/hack: you are already in the interactive version'
									: 'cd: ~/resume: you are already on the plain résumé'
							);
				const node = find(destination(args[0]));
				if (!node) return fail(`cd: ${args[0]}: no such file or directory (try 'ls')`);
				if (node.kind === 'file')
					return fail(`cd: ${args[0]}: not a directory (try 'cat')`);
				if (shut(destination(args[0])))
					return fail(`bash: cd: ${args[0]}: Permission denied`);
				return ok(args);
			},
			run: ([arg]) => {
				const way = exitOf(arg);
				if (way) return host.leave![way]!();
				const path = destination(arg);
				if (path === state.dir) {
					terminal.print(`already at ${path}`);
					return;
				}
				const from = state.cwd;
				const to = realmOf(path);
				state.dir = path;
				if (to !== from) {
					state.cwd = to;
					terminal.print(`routing ${locationPath(from)} -> ${locationPath(to)} ...`);
					navigate({ from, to });
				}
				host.show(path);
				// inside a place, say what is here so there is always a next step
				const folder = find(path) as FsDir;
				if (path.split('/').length > 2) {
					const names = folder.children
						.filter((c) => !isHidden(c.name))
						.map((c) => c.name);
					terminal.print(`${path}: ${names.join('  ')}`);
				}
			}
		},
		cat: {
			desc: 'read: cat <file>',
			parse: (args) => {
				if (!args.length) return fail('usage: cat <file> ...');
				if (args.every((arg) => host.hub?.owns(arg))) return ok(args);
				for (const arg of args) {
					const matches = expand(arg);
					if (!matches.length || !find(matches[0]))
						return fail(`cat: ${arg}: no such file`);
					if (matches.some((m) => find(m)!.kind === 'dir'))
						return fail(`cat: ${arg}: is a directory (try 'ls')`);
					if (matches.some(shut)) return fail(`cat: ${arg}: Permission denied`);
				}
				return ok(args);
			},
			run: (args) => {
				if (args.every((arg) => host.hub?.owns(arg)))
					return args.forEach((a) => machine('cat', a));
				const paths = args.flatMap(expand);
				for (const path of paths) {
					if (paths.length > 1) terminal.print(`==> ${path} <==`);
					const node = find(path)!;
					if (node.kind === 'file') node.lines.forEach((line) => terminal.print(line));
				}
				const here = paths.filter((p) => realmOf(p) === state.cwd);
				if (here.length) host.read?.(here);
				// one record opens; several just light up
				if (here.length === 1 && paths.length === 1)
					host.show(parentPath(here[0]), here[0]);
				else if (here.length) host.ping(here);
			}
		},
		tree: {
			desc: 'draw what is below: tree [path]',
			parse: (args) => {
				const { rest } = flags(args);
				if (rest.length > 1) return fail('tree: one path at a time');
				if (rest[0] && find(at(rest[0]))?.kind !== 'dir')
					return fail(`tree: ${rest[0]}: not a directory`);
				if (shut(rest[0] ? at(rest[0]) : state.dir))
					return fail(`tree: ${rest[0] ?? state.dir}: Permission denied`);
				return ok(args);
			},
			run: (args) => {
				const { flags: f, rest } = flags(args);
				const path = rest[0] ? at(rest[0]) : state.dir;
				terminal.print(path);
				const draw = (folder: FsDir, here: string, indent: string) => {
					const shown = folder.children.filter(
						(c) => f.includes('a') || !isHidden(c.name)
					);
					shown.forEach((child, i) => {
						const last = i === shown.length - 1;
						const at = childPath(here, child.name);
						const closed = child.kind === 'dir' && shut(at);
						terminal.print(
							`${indent}${last ? '└─ ' : '├─ '}${child.name}${child.kind === 'dir' ? '/' : ''}${closed ? '  [error opening dir]' : ''}`
						);
						if (child.kind === 'dir' && !closed)
							draw(child, at, `${indent}${last ? '   ' : '│  '}`);
					});
				};
				draw(find(path) as FsDir, path, '');
			}
		},
		find: {
			desc: 'search names: find <name>',
			parse: (args) => (args.length === 1 ? ok(args) : fail('usage: find <name>')),
			run: ([wanted]) => {
				const needle = wanted.toLowerCase().replace(/\*/g, '');
				const matches = walkable('/', true, (closed) =>
					terminal.print(`find: '${closed}': Permission denied`)
				).filter(({ node }) => node.name.toLowerCase().includes(needle));
				matches.forEach(({ path, node }) =>
					terminal.print(node.kind === 'dir' ? `${path}/` : path)
				);
				if (!matches.length) terminal.print('nothing by that name');
				host.ping(matches.map((m) => m.path));
			}
		},
		grep: {
			desc: 'search inside: grep <text> [path]',
			parse: (args) => {
				const { rest } = flags(args);
				if (!rest.length) return fail('usage: grep <text> [path]');
				const where = rest.length > 1 ? rest.at(-1)! : undefined;
				if (where && !find(at(where))) return fail(`grep: ${where}: no such directory`);
				if (shut(where ? at(where) : state.dir))
					return fail(`grep: ${where ?? state.dir}: Permission denied`);
				return ok(args);
			},
			run: (args) => {
				const { rest } = flags(args);
				const where = rest.length > 1 ? at(rest.at(-1)!) : state.dir;
				const needle = (rest.length > 1 ? rest.slice(0, -1) : rest)
					.join(' ')
					.replace(/^["']|["']$/g, '')
					.toLowerCase();
				const node = find(where)!;
				const files =
					node.kind === 'file'
						? [{ path: where, node }]
						: walkable(where, false, (closed) =>
								terminal.print(`grep: ${closed}: Permission denied`)
							);
				const hits = files.flatMap(({ path, node: f }) =>
					f.kind === 'file'
						? f.lines
								.filter((l) => l.toLowerCase().includes(needle))
								.map((line) => ({ path, line }))
						: []
				);
				hits.slice(0, GREP_LIMIT).forEach(({ path, line }) =>
					terminal.print(`${path}: ${line}`)
				);
				if (hits.length > GREP_LIMIT)
					terminal.print(`... and ${hits.length - GREP_LIMIT} more`);
				if (!hits.length) terminal.print(`no matches under ${where}`);
				host.ping([...new Set(hits.map((h) => h.path))]);
			}
		},
		ps: {
			desc: 'what is running: ps (yours), sudo ps aux (everything)',
			parse: ok,
			run: () => {
				const row = (pid: number, name: string, status: string) =>
					terminal.print(`${String(pid).padEnd(6)}${name.padEnd(16)}${status}`);
				terminal.print('PID   PROCESS         STATE');
				if (!asRoot) {
					for (const p of yours('ps')) row(p.pid, p.name, p.state);
					terminal.print("(only your own. sudo ps aux shows everyone's)");
					return;
				}
				for (const p of everything()) row(p.pid, p.name, p.state);
				const place = getLocation(state.cwd);
				if (state.cwd !== HUB_ID && place)
					terminal.print(`(you are inside ${place.title})`);
			}
		},
		pstree: {
			desc: 'what is running, as a tree of what started it',
			parse: ok,
			run: () => {
				if (unknown('pstree')) return;
				const all = everything();
				/** One parent and what it started, drawn as pstree draws them. */
				const branch = (
					parent: string,
					children: readonly { pid: number; name: string }[]
				) =>
					children.forEach((p, i) => {
						const last = i === children.length - 1;
						const head =
							i === 0
								? `${parent}─${children.length > 1 ? '┬' : '─'}─`
								: `${' '.repeat(parent.length + 1)}${last ? '└' : '├'}─`;
						terminal.print(`${head}${p.name}(${p.pid})`);
					});
				for (const parent of new Set(all.map((p) => p.parent)))
					branch(
						parent,
						all.filter((p) => p.parent === parent)
					);
				const [shell, ...own] = yours('pstree');
				branch(`${shell.name}(${shell.pid})`, own);
			}
		},
		top: {
			desc: 'what is running, busiest first',
			parse: ok,
			run: () => {
				if (unknown('top')) return;
				const load = (state: string) =>
					state.startsWith('down')
						? 0
						: state === 'after you'
							? 99.9
							: state === 'flying'
								? 12.4
								: 3.1;
				const all = everything()
					.map((p) => ({ ...p, cpu: p.pid === WATCHER_PID ? 100 : load(p.state) }))
					.sort((a, b) => b.cpu - a.cpu || a.pid - b.pid);
				terminal.print(
					`top - ${all.length} tasks, ${all.filter((p) => p.cpu > 0).length} running`
				);
				terminal.print('PID   %CPU   PROCESS         STATE');
				for (const p of all)
					terminal.print(
						`${String(p.pid).padEnd(6)}${p.cpu.toFixed(1).padStart(5)}  ${p.name.padEnd(16)}${p.state}`
					);
			}
		},
		kill: {
			desc: 'stop a process: sudo kill <pid|name>',
			parse: (args) => {
				const { rest } = flags(args);
				return rest.length === 1
					? ok(args)
					: fail('usage: sudo kill <pid | name>   (see sudo ps aux)');
			},
			run: (args) => {
				const target = flags(args).rest[0].toLowerCase();
				if (!asRoot) {
					const { error, hint } = denied('kill', target);
					terminal.error(error);
					terminal.print(hint);
					return;
				}
				if (target === 'watcher' || target === String(WATCHER_PID)) {
					terminal.error(notInSudoers('watcher'));
					host.provoke();
					return;
				}
				const service = host.serviceNames.findIndex(
					(id, k) =>
						target === `svc.${id}` ||
						target === id ||
						target === String(SERVICE_PID + k)
				);
				if (service >= 0) {
					const name = `svc.${host.serviceNames[service]}`;
					if (!host.killService(service)) {
						terminal.error(`kill: ${name}: already down`);
						return;
					}
					terminal.print(
						`${name} terminated. the cluster routes round it; restarts in ${host.restartSeconds.service}s.`
					);
					if (state.cwd === HUB_ID)
						terminal.print('(its gate still opens: nothing here is locked)');
					host.provoke();
					return;
				}
				const drones = host.drones();
				const i = drones.findIndex(
					(_, k) => target === `drone.${k}` || target === String(DRONE_PID + k)
				);
				if (i < 0) {
					terminal.error(`kill: ${target}: no such process (see sudo ps aux)`);
					return;
				}
				if (!host.killDrone(i)) {
					terminal.error(`kill: drone.${i}: already down`);
					return;
				}
				terminal.print(
					`drone.${i} terminated. the system restarts it in ${host.restartSeconds.drone}s.`
				);
				host.provoke();
			}
		},
		pkill: {
			desc: 'stop every process of a name: sudo pkill <name>',
			parse: (args) => {
				const { rest } = flags(args);
				return rest.length === 1
					? ok(args)
					: fail('usage: sudo pkill <name>   (see sudo ps aux)');
			},
			run: (args) => killByName('pkill', flags(args).rest[0].toLowerCase())
		},
		killall: {
			desc: 'stop every process of a name: sudo killall <name>',
			parse: (args) => {
				const { rest } = flags(args);
				return rest.length === 1
					? ok(args)
					: fail('usage: sudo killall <name>   (see sudo ps aux)');
			},
			run: (args) => killByName('killall', flags(args).rest[0].toLowerCase())
		},
		man: {
			desc: 'how a command works: man <command>',
			parse: (args) => {
				if (args.length !== 1) return fail('usage: man <command>');
				return Object.hasOwn(MAN, args[0])
					? ok(args)
					: fail(`man: no entry for ${args[0]}`);
			},
			run: ([name]) => MAN[name].forEach((line) => terminal.print(line))
		},
		...(host.log && {
			close: {
				desc: 'fold the terminal log away (the prompt stays): open brings it back',
				parse: (args: string[]) => (args.length ? fail('usage: close') : ok(args)),
				run: () => host.log!(false)
			}
		}),
		open: {
			desc: 'open the terminal log, or follow a link: open [file]',
			parse: (args) => {
				if (!args.length && host.log) return ok(args);
				if (args.length !== 1) return fail('usage: open [file]');
				const node = find(at(args[0]));
				if (!node) return fail(`open: ${args[0]}: no such file`);
				return node.kind === 'file' && node.href
					? ok(args)
					: fail(`open: ${args[0]}: not a link`);
			},
			run: ([arg]) => {
				if (arg === undefined) return host.log!(true);
				const node = find(at(arg));
				if (node?.kind !== 'file' || !node.href) return;
				terminal.print(`opening ${node.href} ...`);
				host.open(node.href);
			}
		},
		history: {
			desc: 'what you have typed',
			parse: ok,
			run: () =>
				host
					.history()
					.forEach((line, i) => terminal.print(`${String(i + 1).padStart(4)}  ${line}`))
		}
	};
	return commands;
};
