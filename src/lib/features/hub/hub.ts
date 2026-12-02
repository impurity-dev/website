/**
 * The hub's machine: one state machine across the whole of the city's journey.
 *
 *   hub:     arriving → chapter → at-door
 *   chapter: here → investigating → solved → emerging → crossing → there → (the next chapter: here)
 *            (investigating holds the puzzle's own machine: its steps)
 *
 * A chapter is a crossing from one place to the next with a puzzle in the way; fixing the puzzle
 * makes the way rise out of the water, and the visitor may then walk it. Nothing here draws:
 * `rising` (city/terrain.ts) says how far each way has come, and the city draws it.
 */
import { Machine, type StateDef } from '$lib/core/machine';
import { hops, landmark, lengthOfWay, rising, sinkAll, TERRAIN } from '$lib/features/city';
import { CHAPTERS, type Chapter } from './chapters';
import { createPuzzle, type Puzzle } from './puzzle';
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

type HubState = 'arriving' | 'chapter' | 'at-door';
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
	'curl'
] as const;

export type Told = { lines: string[]; error?: string; said?: string[] };

export const createHub = ({ ghost = () => false }: { ghost?: () => boolean } = {}) => {
	const world = new HubWorld();
	let index = 0;
	let puzzle: Puzzle | undefined;
	/** The ways that have been opened, and how far each one's wave has come. */
	const waves = new Map<string, number>();
	let said: string[] = [];
	const spoken = new Set<(lines: string[]) => void>();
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
					speak(c.solved);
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

	const states: Record<HubState, StateDef<HubState, HubEvent>> = {
		arriving: { to: ['chapter'], on: { begin: () => 'chapter' } },
		chapter: {
			to: ['at-door'],
			child: chapter,
			on: { arrive: (e) => (landmark(e.node).kind === 'door' ? 'at-door' : undefined) }
		},
		'at-door': {
			to: ['chapter'],
			on: { depart: () => 'chapter', arrive: () => undefined }
		}
	};
	const machine = new Machine<HubState, HubEvent>({ id: 'hub', initial: 'arriving', states });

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

	const api = {
		machine,
		chapter,
		world,
		get puzzle() {
			return puzzle;
		},
		/** Where it is, outermost first. */
		path: () => machine.path(),
		start: () => {
			machine.start();
			machine.send({ type: 'begin' });
		},
		stop: () => machine.stop(),
		reset: () => {
			machine.stop();
			world.reset();
			index = 0;
			puzzle = undefined;
			waves.clear();
			sinkAll();
			said = [];
			machine.start();
			machine.send({ type: 'begin' });
		},
		/** The crew's lines since last asked for. */
		drain: () => {
			const out = said;
			said = [];
			return out;
		},
		onSaid: (f: (lines: string[]) => void) => {
			spoken.add(f);
			return () => void spoken.delete(f);
		},
		/** Time passes: every way that has been opened rises in a wave from its start. */
		tick: (dt: number) => {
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
			chapter.send({ type: 'depart' });
			for (const c of CHAPTERS) if (c.from === from || c.to === from) rising[c.way].whole = false;
		},
		/** The visitor has come to a landmark. */
		arrived: (node: string) => {
			const c = current();
			if (c && node === c.to) {
				chapter.send({ type: 'arrived' });
				if (CHAPTERS[index + 1]) {
					index++;
					chapter.send({ type: 'next' });
					chapter.send({ type: 'begin' });
				}
			}
			machine.send({ type: 'arrive', node });
		},
		left: () => void machine.send({ type: 'depart' }),
		/** A command of the machine's own shell, or ls/cat of one of its paths. */
		exec: (name: string, args: string[]): Told =>
			quietly(() => {
				let reply: Reply;
				if (name === 'ls') reply = world.ls(args[0] ?? '/');
				else if (name === 'cat') reply = world.cat(args[0] ?? '');
				else if (name === 'mount') reply = world.mount(args);
				else if (name === 'umount') reply = world.umount(args);
				else if (name === 'lsblk') reply = world.lsblk();
				else if (name === 'df') reply = world.df();
				else if (name === 'systemctl') reply = world.systemctl(args);
				else if (name === 'journalctl') reply = world.journalctl(args);
				else if (name === 'ss') reply = world.ss();
				else if (name === 'curl') reply = world.curl(args);
				else reply = { lines: [], error: `${name}: command not found` };
				chapter.send({ type: 'ran' });
				return { ...reply, said: api.drain() };
			}),
		owns
	};
	return api;
};
export type Hub = ReturnType<typeof createHub>;
