/**
 * The hub's machine: one state machine across the whole of the city's journey.
 *
 *   hub:     arriving → chapter → at-door
 *   chapter: here → investigating → solved → emerging → crossing → there
 *            (investigating holds the puzzle's own machine: its steps)
 *
 * A chapter is a crossing from one place to the next with a puzzle in the way; fixing the puzzle
 * makes the way rise out of the water, and the visitor may then walk it. Nothing here draws:
 * `rising` (city/terrain.ts) says how far the way has come, and the city draws it.
 */
import { Machine } from '$lib/core/machine';
import { landmark, route, lengthOfLeg, rising, TERRAIN, tilesFor } from '$lib/features/city';
import { CHAPTERS, type Chapter } from './chapters';
import { createPuzzle, type Puzzle } from './puzzle';
import { HubWorld, owns, type Reply } from './world';

type ChapterState = 'here' | 'investigating' | 'solved' | 'emerging' | 'crossing' | 'there';
type ChapterEvent =
	| { type: 'begin' }
	| { type: 'ran' }
	| { type: 'skip' }
	| { type: 'tick'; dt: number }
	| { type: 'depart' }
	| { type: 'arrived' };

type HubState = 'arriving' | 'chapter' | 'at-door';
type HubEvent = { type: 'begin' } | { type: 'arrive'; node: string } | { type: 'depart' };

/** The commands of the machine's own shell. */
export const WORDS = ['mount', 'umount', 'lsblk', 'df'] as const;

export type Told = { lines: string[]; error?: string; said?: string[] };

export const createHub = ({ ghost = () => false }: { ghost?: () => boolean } = {}) => {
	const world = new HubWorld();
	let index = 0;
	let puzzle: Puzzle | undefined;
	let wave = 0;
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
	const waySeconds = (c: Chapter) => {
		const legs = route(c.from, c.to) ?? [];
		return legs.reduce((n, l) => n + lengthOfLeg(l), 0);
	};

	const chapter = new Machine<ChapterState, ChapterEvent>({
		id: 'chapter',
		initial: 'here',
		states: {
			here: {
				to: ['investigating'],
				enter: () => {
					rising.revealed = 0;
					rising.whole = true;
					wave = 0;
				},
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
				to: ['emerging', 'crossing'],
				enter: () => {
					speak(current()?.solved ?? []);
				},
				on: { tick: () => 'emerging', depart: () => 'crossing' }
			},
			emerging: {
				to: ['crossing', 'there'],
				on: { depart: () => 'crossing' }
			},
			crossing: { to: ['there'], on: { arrived: () => 'there' } },
			there: { to: [], on: {} }
		}
	});

	const states: Record<HubState, import('$lib/core/machine').StateDef<HubState, HubEvent>> = {
		arriving: { to: ['chapter'], on: { begin: () => 'chapter' } },
		chapter: {
			to: ['at-door'],
			child: chapter,
			on: {
				arrive: (e) => (landmark(e.node).kind === 'door' ? 'at-door' : undefined)
			}
		},
		'at-door': {
			to: ['chapter'],
			on: { depart: () => 'chapter', arrive: () => undefined }
		}
	};
	const machine = new Machine<HubState, HubEvent>({ id: 'hub', initial: 'arriving', states });

	const reveal = (dt: number) => {
		const c = current();
		if (!c || !chapter.is('solved', 'emerging', 'crossing', 'there')) return;
		const length = waySeconds(c);
		wave = Math.min(length + TERRAIN.ahead, wave + TERRAIN.wave * dt);
		rising.revealed = wave;
		rising.whole = chapter.is('solved', 'emerging');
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
			rising.revealed = 0;
			rising.whole = true;
			wave = 0;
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
		/** Time passes. */
		tick: (dt: number) => {
			chapter.send({ type: 'tick', dt });
			reveal(dt);
		},
		/** Whether the way ahead is open: undefined, or why not. */
		gate: (to: string): string | undefined => {
			const c = current();
			const here = c && landmark(c.from);
			if (!c || !chapter.is('here', 'investigating')) return undefined;
			if (to === c.from || !here) return undefined;
			if (ghost()) {
				api.skip();
				return undefined;
			}
			return `go: the way to ${landmark(c.to).names[0]} is under the water. ${puzzle?.say() ?? ''} (type 'hint' for help, 'skip puzzle' to skip it)`.trim();
		},
		/** The visitor has come to the hub: the crew says what is in the way. */
		welcome: () => void chapter.send({ type: 'begin' }),
		skip: (): string[] =>
			quietly(() => {
				if (!chapter.is('here', 'investigating')) return ['there is nothing to skip here.'];
				chapter.send({ type: 'begin' });
				chapter.send({ type: 'skip' });
				return ['you wave a hand and the machine fixes itself. (skipped)', ...api.drain()];
			}),
		hint: (): string[] => {
			if (!puzzle || puzzle.solved) return ['no hint: nothing is wrong here now.'];
			return [puzzle.hint()];
		},
		/** The visitor started along the way. */
		departed: () => {
			chapter.send({ type: 'depart' });
			rising.whole = false;
		},
		/** The visitor has come to a landmark. */
		arrived: (node: string) => {
			const c = current();
			if (c && node === c.to) chapter.send({ type: 'arrived' });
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
				else reply = { lines: [], error: `${name}: command not found` };
				chapter.send({ type: 'ran' });
				return { ...reply, said: api.drain() };
			}),
		owns,
		/** How many tiles the way has, for tests. */
		tiles: () => {
			const c = current();
			return c ? tilesFor(route(c.from, c.to) ?? []) : [];
		}
	};
	return api;
};
export type Hub = ReturnType<typeof createHub>;
