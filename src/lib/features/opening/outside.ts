/**
 * The water outside the city, where a new arrival may wander before anything notices them: a
 * few places to wade to, something to read at each, and the gates in plain sight with no way
 * to them. The shell's words here are the real ones, bent to fit. Pure: where you are and a
 * line in; what is said and where you go out.
 */
import { Machine, type StateDef } from '$lib/core/machine';

export const SPOTS = ['landing', 'buoy', 'hull', 'pylon', 'wheel'] as const;
export type Spot = (typeof SPOTS)[number];

/** What the head can be turned to out here: a spot, the far gates, or the top of the tower. */
export type LookId = Spot | 'gates' | 'eye';
export const LOOKS: readonly LookId[] = [...SPOTS, 'gates', 'eye'];

const FILES: Record<Spot, { name: string; lines: string[] }> = {
	landing: {
		name: 'jack.log',
		lines: [
			'uplink opened here.',
			'water temperature: 37.0 C',
			'(that is the temperature of a body)'
		]
	},
	buoy: {
		name: 'buoy.log',
		lines: [
			'relay buoy 7',
			'clients seen today: 1',
			'clients seen yesterday: 1',
			'same client: yes'
		]
	},
	hull: {
		name: 'name.txt',
		lines: ['scratched into the planks: M. KAY, MAINTENANCE', 'under it, deeper: DO NOT LOOK UP']
	},
	pylon: {
		name: 'sign.txt',
		lines: [
			'PERIMETER LAMPS CHECKED NIGHTLY',
			'added in grease pencil: the one at the top is not ours'
		]
	},
	wheel: {
		name: 'tally.txt',
		lines: ['a tally cut round the rim: 11408 strokes', 'the last one is still bright']
	}
};

/** Said, quietly, as one more place is reached. */
const UNEASE = [
	'A lamp high on the tower came on, and went off again.',
	'The swell stopped for a moment. All of it at once.'
];

/** Places waded to, things read, or tries at the gates, after which something notices. */
export const NOTICE = { places: 3, reads: 3, gates: 2 } as const;

/** Words that name the city or what is in it: all of it across open water. */
const CITY =
	/^\/?(?:~\/)?(about|experience|projects|skills|contact|city|gates?|harbour|edge|tower)\/?$/;

export type Wandered = {
	/** Whether this was a word of the water at all. */
	ours: boolean;
	lines: string[];
	error?: string;
	/** Turn the head to this. */
	look?: LookId;
};

type Input = { type: 'wade'; to: Spot };

export const createOutside = () => {
	const states = Object.fromEntries(
		SPOTS.map((spot): [Spot, StateDef<Spot, Input>] => [
			spot,
			{
				to: SPOTS.filter((other) => other !== spot),
				on: { wade: ({ to }) => (to === spot ? undefined : to) }
			}
		])
	) as Record<Spot, StateDef<Spot, Input>>;
	const machine = new Machine<Spot, Input>({ id: 'outside', initial: 'landing', states });

	let places = new Set<Spot>();
	let reads = new Set<Spot>();
	let gates = 0;
	let listed = false;

	const here = (): Spot => (machine.running ? machine.state : 'landing');
	const named = (word: string) => SPOTS.find((s) => s === word.replace(/^\/|\/$/g, ''));
	const listing = () => [
		`here: ${FILES[here()].name}`,
		`you can make out: ${SPOTS.filter((s) => s !== here())
			.map((s) => `${s}/`)
			.join('  ')}`,
		'across the water: the gates of the city. nothing reaches them from here.'
	];
	const out = (lines: string[], more: Partial<Wandered> = {}): Wandered => ({
		ours: true,
		lines,
		...more
	});

	const wade = (to: Spot): Wandered => {
		if (to === here()) return out([`you are at the ${to} already.`], { look: to });
		machine.send({ type: 'wade', to });
		const first = !places.has(to) && to !== 'landing';
		if (first) places.add(to);
		const unease = first ? UNEASE[places.size - 1] : undefined;
		return out([`you wade to the ${to}.`, ...(unease ? [unease] : [])]);
	};
	const shut = (): Wandered => {
		gates++;
		return out([], {
			error: 'no route: the gates stand across open water. (skip goes straight to the city)',
			look: 'gates'
		});
	};

	return {
		machine,
		get spot() {
			return here();
		},
		/** Whether the visitor has done enough out here to be found. */
		get noticed() {
			return places.size >= NOTICE.places || reads.size >= NOTICE.reads || gates >= NOTICE.gates;
		},
		/** A line worth trying next. */
		suggest: (): string => {
			if (!listed && !places.size) return 'ls';
			if (!reads.has(here()) && here() !== 'landing') return `cat ${FILES[here()].name}`;
			return `cd ${SPOTS.find((s) => s !== here() && s !== 'landing' && !places.has(s)) ?? 'landing'}`;
		},
		start: () => {
			places = new Set();
			reads = new Set();
			gates = 0;
			listed = false;
			machine.start();
		},
		stop: () => machine.stop(),
		path: () => machine.path(),
		offer: (input: Input) => machine.offer(input),
		hear: (line: string): Wandered => {
			const [name = '', ...rest] = line.trim().toLowerCase().split(/\s+/);
			const word = rest.at(-1) ?? '';
			if (name === 'help')
				return out([
					'ls            what you can make out      cat <file>   read what is here',
					'cd <place>    wade there                 look <thing> turn your head',
					'pwd           where you are              skip         straight to the city'
				]);
			if (name === 'ls') {
				listed = true;
				return out(listing());
			}
			if (name === 'pwd') return out([`/outside/${here()}`]);
			if (name === 'cd' || name === 'go') {
				if (!word || word === '..' || word === '/' || word === '~') return wade('landing');
				const to = named(word);
				if (to) return wade(to);
				if (CITY.test(word)) return shut();
				return out([], { error: `${name}: ${word}: nothing by that name out here (try ls)` });
			}
			if (name === 'cat') {
				const spot = SPOTS.find((s) => word.endsWith(FILES[s].name));
				if (!spot) return out([], { error: `cat: ${word || '?'}: no such file out here` });
				if (spot !== here())
					return out([], { error: `cat: too far to read. cd ${spot} first.`, look: spot });
				reads.add(spot);
				return out(FILES[spot].lines, { look: spot });
			}
			if (name === 'look') {
				const to = word === 'tower' ? 'eye' : LOOKS.find((l) => l === word.replace(/\/$/, ''));
				if (!to) return out([], { error: 'look: at what? a place, the gates, or the tower' });
				return out(
					[
						to === 'eye'
							? 'the top of the tower is lost in cloud. you look away first, without deciding to.'
							: `you look at the ${to}.`
					],
					{ look: to }
				);
			}
			return { ours: false, lines: [] };
		}
	};
};
export type Outside = ReturnType<typeof createOutside>;

/** What a half-typed line out on the water is about, so that the head can turn to it. */
export const facingOutside = (line: string) => {
	const found = /^\s*(?:cd|go|look)\s+([a-z]+)\/?\s*$/i.exec(line);
	if (!found) return undefined;
	const typed = found[1].toLowerCase();
	const matches = LOOKS.filter((name) => name.startsWith(typed));
	if (matches.length !== 1) return undefined;
	return {
		what: `water:${matches[0]}`,
		strength: 0.4 + 0.6 * Math.min(1, typed.length / matches[0].length)
	};
};
