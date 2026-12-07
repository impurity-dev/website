/**
 * The hub's machine: one state machine across the whole of the city's journey.
 *
 *   hub:     arriving → chapter ⇄ at-door | finale (the tower's summit)
 *   chapter: here → investigating → solved → emerging → crossing → there → (the next chapter: here)
 *            (investigating holds the puzzle's own machine: its steps)
 *
 * The chapter's machine runs beside the hub's, not inside one of its states: going to a door or
 * up the tower must not forget the crossing in hand.
 *
 * A chapter is a crossing from one place to the next with a puzzle in the way; fixing the puzzle
 * makes the way rise out of the water, and the visitor may then walk it. Nothing here draws:
 * `rising` (city/terrain.ts) says how far each way has come, and the city draws it.
 */
import { Machine, type StateDef } from '$lib/core/machine';
import { hops, landmark, lengthOfWay, rising, sinkAll, TERRAIN } from '$lib/visit/city/realm';
import { BUILDINGS, type WardId } from '$lib/sims/topology';
import { CHAPTERS, FINALE, WARD_TALK, type Chapter } from './chapters';
import { createPuzzle, type Puzzle } from '$lib/kit/puzzle';
import { HubWorld, owns, type Reply } from './world';

type ChapterState = 'here' | 'investigating' | 'solved' | 'emerging' | 'crossing' | 'there';
type ChapterEvent =
	| { type: 'begin' }
	| { type: 'ran' }
	| { type: 'skip' }
	| { type: 'tick' }
	| { type: 'depart' }
	| { type: 'arrived' }
	| { type: 'next' };

type HubState = 'arriving' | 'chapter' | 'at-door' | 'finale';
type HubEvent = { type: 'begin' } | { type: 'arrive'; node: string } | { type: 'depart' };

/** The commands of the machine's own shell. */
export const WORDS = [
	'mount',
	'umount',
	'lsblk',
	'df',
	'systemctl',
	'journalctl',
	'ss',
	'curl',
	'chmod',
	'ssh',
	'replay'
] as const;

export type Told = { lines: string[]; error?: string; said?: string[] };

export const createHub = ({ ghost = () => false }: { ghost?: () => boolean } = {}) => {
	const world = new HubWorld();
	let index = 0;
	let puzzle: Puzzle<HubWorld> | undefined;
	/** The ways that have been opened, and how far each one's wave has come. */
	const waves = new Map<string, number>();
	let said: string[] = [];
	let since = 0;
	const spoken = new Set<(lines: string[]) => void>();
	const fixes = new Set<(toward: string) => void>();
	/** While a command is being answered its lines go in the reply, not out to the listeners. */
	let quiet = false;
	const speak = (lines: string[]) => {
		if (!lines.length) return;
		if (quiet) said.push(...lines);
		else spoken.forEach((f) => f(lines));
	};
	const quietly = <T>(f: () => T): T => {
		quiet = true;
		try {
			return f();
		} finally {
			quiet = false;
		}
	};

	const current = (): Chapter | undefined => CHAPTERS[index];
	const opened = (c: Chapter) => waves.has(c.way);
	const open = (c: Chapter) => {
		if (!waves.has(c.way)) waves.set(c.way, 0);
	};
	/** The sections whose buildings the crew has pointed out, and whether the top was reached. */
	const shown = new Set<string>();
	/** The wards the crew has had its say about. */
	const talked = new Set<WardId>();
	let climbed = false;
	/** The chapter being begun was opened before the visitor came to it. */
	let behind = false;

	const chapter = new Machine<ChapterState, ChapterEvent>({
		id: 'chapter',
		initial: 'here',
		states: {
			here: {
				to: ['investigating'],
				on: { begin: () => 'investigating', ran: () => 'investigating' }
			},
			investigating: {
				to: ['solved'],
				// the puzzle's own machine lives inside: its steps show in the path
				child: {
					start: () => {
						const c = current();
						if (!c) return;
						puzzle = createPuzzle(c.puzzle, world);
						puzzle.start();
						// a way opened already has nothing to say about what is in it
						if (opened(c)) return;
						const line = puzzle.say();
						speak([...c.intro, ...(line ? [line] : [])]);
					},
					stop: () => puzzle?.stop(),
					path: () => puzzle?.machine.path() ?? []
				},
				on: {
					ran: () => {
						puzzle?.check();
						return puzzle?.solved ? 'solved' : undefined;
					},
					skip: () => {
						puzzle?.solve();
						return 'solved';
					}
				}
			},
			solved: {
				to: ['emerging', 'crossing', 'there'],
				enter: () => {
					const c = current();
					if (!c) return;
					open(c);
					if (behind) return;
					speak(c.solved);
					fixes.forEach((f) => f(landmark(c.to).names[0]));
				},
				on: { tick: () => 'emerging', depart: () => 'crossing', arrived: () => 'there' }
			},
			emerging: {
				to: ['crossing', 'there'],
				on: { depart: () => 'crossing', arrived: () => 'there' }
			},
			crossing: { to: ['there'], on: { arrived: () => 'there' } },
			// arrived: the next crossing, if there is one, begins where this ended
			there: {
				to: ['here'],
				on: {
					next: () => (CHAPTERS[index] ? 'here' : undefined)
				}
			}
		}
	});

	/** Where an arrival takes the hub: a door, the summit, or on along the road. */
	const arrivedAt = (node: string): HubState => {
		const { kind } = landmark(node);
		return kind === 'door' ? 'at-door' : kind === 'summit' ? 'finale' : 'chapter';
	};
	const arrive = ({ node }: { node: string }) => {
		const next = arrivedAt(node);
		return next === machine.state ? undefined : next;
	};
	const depart = () => (machine.is('chapter') ? undefined : 'chapter');
	const states: Record<HubState, StateDef<HubState, HubEvent>> = {
		arriving: { to: ['chapter'], on: { begin: () => 'chapter' } },
		chapter: { to: ['at-door', 'finale'], on: { arrive } },
		'at-door': {
			to: ['chapter', 'finale'],
			// the ground that is up sinks while you wait, so that nothing stands in front of the door
			enter: () => {
				for (const way of waves.keys()) rising[way].aside = true;
			},
			exit: () => {
				for (const way of waves.keys()) rising[way].aside = false;
			},
			on: { arrive, depart }
		},
		finale: {
			to: ['chapter', 'at-door'],
			enter: () => {
				climbed = true;
				// the view from the top: everything opened stands out of the water at once
				for (const way of waves.keys()) rising[way].whole = true;
				speak(FINALE);
			},
			exit: () => {
				for (const way of waves.keys()) rising[way].whole = false;
			},
			on: { arrive, depart }
		}
	};
	const machine = new Machine<HubState, HubEvent>({ id: 'hub', initial: 'arriving', states });

	/** Start the chapter in hand: the crew says what is in its way. */
	const begin = () => {
		const c = current();
		// opened already (a ghost went through): nothing left to puzzle over, or to say
		behind = !!c && opened(c);
		chapter.send({ type: 'begin' });
		if (behind) chapter.send({ type: 'skip' });
		behind = false;
	};

	/** Point out the buildings of a ward the first time the visitor comes to it. */
	const pointOut = (ward: WardId) => {
		const talk = WARD_TALK[ward];
		if (talk && !talked.has(ward)) {
			talked.add(ward);
			speak([talk]);
		}
		for (const [section, building] of Object.entries(BUILDINGS)) {
			if (shown.has(section) || landmark(`door:${section}`).ward !== ward) continue;
			shown.add(section);
			speak([
				`[ORIN] You can reach ${building.name} from here (${building.why}). 'go ${section}' takes you to it.`
			]);
		}
	};

	/** Which chapters a way from one landmark to another has to cross, in order. */
	const crossings = (from: string, to: string): Chapter[] => {
		const path = hops(from, to) ?? [];
		const out: Chapter[] = [];
		for (let i = 1; i < path.length; i++) {
			const c = CHAPTERS.find(
				(x) =>
					(x.from === path[i - 1] && x.to === path[i]) ||
					(x.to === path[i - 1] && x.from === path[i])
			);
			if (c) out.push(c);
		}
		return out;
	};

	/** Leave a chapter solved at once (ghost, skip): its way will rise. */
	const forceOpen = (c: Chapter) => {
		open(c);
		if (c === current() && chapter.is('here', 'investigating')) {
			chapter.send({ type: 'begin' });
			chapter.send({ type: 'skip' });
		}
	};

	/** Everything before chapter `count` done, its ways risen, and that one still to begin. */
	const advance = (count: number) => {
		for (const c of CHAPTERS.slice(0, count)) {
			waves.set(c.way, lengthOfWay(c.way) + TERRAIN.ahead);
			rising[c.way].revealed = waves.get(c.way)!;
		}
		while (index < count) {
			begin();
			chapter.send({ type: 'arrived' });
			if (!CHAPTERS[index + 1]) break;
			index++;
			chapter.send({ type: 'next' });
		}
	};

	const api = {
		machine,
		chapter,
		world,
		get puzzle() {
			return puzzle;
		},
		/** Where it is: the hub, then the chapter in hand and its puzzle. */
		path: () => [...machine.path(), ...chapter.path()],
		start: () => {
			machine.start();
			chapter.start();
			machine.send({ type: 'begin' });
		},
		stop: () => {
			chapter.stop();
			machine.stop();
		},
		reset: () => {
			api.stop();
			world.reset();
			index = 0;
			puzzle = undefined;
			waves.clear();
			sinkAll();
			said = [];
			since = 0;
			shown.clear();
			talked.clear();
			climbed = false;
			api.start();
		},
		/**
		 * Stand at a landmark as if the journey had led there (the admin map): from a fresh
		 * start, every crossing on the way is done.
		 */
		jump: (node: string) => {
			api.reset();
			quietly(() => {
				advance(CHAPTERS.indexOf(crossings(CHAPTERS[0].from, node).at(-1)!) + 1);
				api.arrived(node);
			});
			said = [];
		},
		/** The crew's lines since last asked for. */
		drain: () => {
			const out = said;
			said = [];
			return out;
		},
		/** Told when what was in the way is fixed, with where the way leads. */
		onSolved: (f: (toward: string) => void) => {
			fixes.add(f);
			return () => void fixes.delete(f);
		},
		onSaid: (f: (lines: string[]) => void) => {
			spoken.add(f);
			return () => void spoken.delete(f);
		},
		/** Time passes: every way that has been opened rises in a wave from its start. */
		tick: (dt: number) => {
			world.tick(dt);
			// a puzzle can be solved by waiting (a backlog draining): look at the world now and then
			since += dt;
			if (since >= 0.5 && chapter.is('investigating')) {
				since = 0;
				chapter.send({ type: 'ran' });
			}
			chapter.send({ type: 'tick' });
			for (const [id, wave] of waves) {
				const length = lengthOfWay(id);
				const next = Math.min(length + TERRAIN.ahead, wave + TERRAIN.wave * dt);
				waves.set(id, next);
				rising[id].revealed = next;
			}
		},
		/** Whether the way from one landmark to another is open: undefined, or why not. */
		gate: (from: string | undefined, to: string): string | undefined => {
			if (!from) return undefined;
			const shut = crossings(from, to).filter((c) => !opened(c));
			if (!shut.length) return undefined;
			if (ghost()) {
				shut.forEach(forceOpen);
				return undefined;
			}
			const first = shut[0];
			const name = landmark(first.to).names[0];
			if (first !== current())
				return `go: the way on to ${name} is shut. first, go as far as ${landmark(first.from).names[0]}.`;
			return `go: the way to ${name} is under the water. ${puzzle?.say() ?? ''} (type 'hint' for help, 'skip puzzle' to skip it)`.trim();
		},
		/** The visitor has welcomed to the hub: the crew says what is in the way. */
		welcome: () => void chapter.send({ type: 'begin' }),
		skip: (): string[] =>
			quietly(() => {
				const c = current();
				if (!c || !chapter.is('here', 'investigating')) return ['there is nothing to skip here.'];
				forceOpen(c);
				return ['you wave a hand and the machine fixes itself. (skipped)', ...api.drain()];
			}),
		hint: (): string[] => {
			if (!puzzle || puzzle.solved || !chapter.is('investigating'))
				return ['no hint: nothing is wrong here now.'];
			return [puzzle.hint()];
		},
		/** The visitor set off from a landmark: the ways from it stop showing all of themselves. */
		departed: (from: string | undefined) => {
			machine.send({ type: 'depart' });
			chapter.send({ type: 'depart' });
			for (const c of CHAPTERS) if (c.from === from || c.to === from) rising[c.way].whole = false;
		},
		/** The visitor has come to a landmark. */
		arrived: (node: string) => {
			const { kind, ward } = landmark(node);
			let c = current();
			// a ghost may go through several ways at once: every crossing behind the visitor is done
			while (c && opened(c) && !chapter.is('there')) {
				const next = CHAPTERS[index + 1];
				// a door in the ward the way leads to is as good as its plaza
				const reached = ward === landmark(c.to).ward;
				if (!reached && !(next && opened(next))) break;
				chapter.send({ type: 'arrived' });
				if (reached) speak(c.arrived ?? []);
				if (!next) break;
				index++;
				chapter.send({ type: 'next' });
				begin();
				c = current();
			}
			if (kind === 'plaza') pointOut(ward);
			machine.send({ type: 'arrive', node });
		},
		/** The ward the journey leads to next, for the signal; nothing once it has all been seen. */
		next: (): WardId | undefined => {
			const c = current();
			if (!c || chapter.is('there')) return climbed ? undefined : 'tower';
			return landmark(opened(c) ? c.to : c.from).ward;
		},
		/** A command of the machine's own shell, or ls/cat of one of its paths. */
		exec: (name: string, args: string[]): Told =>
			quietly(() => {
				let reply: Reply;
				if (name === 'ls')
					reply = world.ls(args.find((a) => a !== '-l') ?? '/', args.includes('-l'));
				else if (name === 'cat') reply = world.cat(args[0] ?? '');
				else if (name === 'mount') reply = world.mount(args);
				else if (name === 'umount') reply = world.umount(args);
				else if (name === 'lsblk') reply = world.lsblk();
				else if (name === 'df') reply = world.df();
				else if (name === 'systemctl') reply = world.systemctl(args);
				else if (name === 'journalctl') reply = world.journalctl(args);
				else if (name === 'ss') reply = world.ss();
				else if (name === 'curl') reply = world.curl(args);
				else if (name === 'chmod') reply = world.chmod(args);
				else if (name === 'ssh') reply = world.ssh(args);
				else if (name === 'replay') reply = world.replay(args);
				else reply = { lines: [], error: `${name}: command not found` };
				chapter.send({ type: 'ran' });
				return { ...reply, said: api.drain() };
			}),
		owns
	};
	return api;
};
export type Hub = ReturnType<typeof createHub>;
