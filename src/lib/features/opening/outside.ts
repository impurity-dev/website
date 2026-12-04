/**
 * The street outside the city, where a new arrival may wander before anything notices them: a
 * few places to walk to, something to read at each, things to look at, the arcade at the end,
 * and a shutter down across the other end, with no way out. The shell's words here are the
 * real ones, bent to fit. Pure: where you are and a line in; what is said and where you go out.
 */
import { Machine, type StateDef } from '$lib/core/machine';

export const SPOTS = ['mouth', 'stall', 'door'] as const;
export type Spot = (typeof SPOTS)[number];

/** Things in the street that can be looked at, but not walked to. */
export const THINGS = [
	'arcade',
	'signs',
	'lanterns',
	'vending',
	'wires',
	'rail',
	'shutter'
] as const;
export type Thing = (typeof THINGS)[number];

/** What the head can be turned to out here: a spot, a thing, or the tower over the roofs. */
export type LookId = Spot | Thing | 'eye';
export const LOOKS: readonly LookId[] = [...SPOTS, ...THINGS, 'eye'];

const FILES: Record<Spot, { name: string; lines: string[] }> = {
	mouth: {
		name: 'jack.log',
		lines: [
			'uplink opened here.',
			'rain temperature: 37.0 C',
			'(that is the temperature of a body)'
		]
	},
	stall: {
		name: 'menu.txt',
		lines: [
			'NOODLES · OPEN LATE',
			'shoyu · miso · black garlic',
			"on the regulars' board, one tab: 11408 bowls, all paid"
		]
	},
	door: {
		name: 'hours.txt',
		lines: [
			'IRIS · AMUSEMENTS',
			'HOURS: ALWAYS OPEN',
			'scratched into the frame: M. KAY WAS HERE',
			'under it, deeper: DO NOT LOOK UP'
		]
	}
};

/** What each thing looks like, turned to. */
const SIGHTS: Record<Thing, string> = {
	arcade:
		'IRIS. the whole front is light: cabinets glowing behind the glass, a jingle leaking out.',
	signs:
		'signs stacked down every wall, Japanese and English, humming. one of them is out of step.',
	lanterns: 'paper lanterns strung across the street, swaying a little in no wind at all.',
	vending: 'vending machines, lit and humming. a can drops in one. nobody is there.',
	wires: 'wires slung roof to roof, thick with years of other wires.',
	rail: 'an elevated rail crosses the far end, over an alley. the line is quiet.',
	shutter:
		'a steel shutter rolled down across the end of the street, a barrier striped before it. ROAD CLOSED, in two languages. nobody has opened it in a long time.'
};

/** Where a spot is called something else by the visitor. */
const ALIASES: Record<string, Spot> = { arcade: 'door', iris: 'door', start: 'mouth' };

/** Said, quietly, as one more place is reached. */
const UNEASE = [
	'A lamp high on the tower behind you came on, and went off again.',
	'Every sign in the street flickered at once. Then only one.'
];

/** Words that name the city beyond the street, or a way out of it: none open from here. */
const CITY =
	/^\/?(?:~\/)?(about|experience|projects|skills|contact|city|gates?|harbour|edge|tower|out|exit)\/?$/;

export type Wandered = {
	/** Whether this was a word of the street's at all. */
	ours: boolean;
	lines: string[];
	error?: string;
	/** Turn the head to this. */
	look?: LookId;
	/** In through the arcade's doors. */
	enter?: boolean;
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
	const machine = new Machine<Spot, Input>({ id: 'outside', initial: 'mouth', states });

	let places = new Set<Spot>();
	let reads = new Set<Spot>();
	let gates = 0;
	let listed = false;

	const here = (): Spot => (machine.running ? machine.state : 'mouth');
	const named = (word: string) => {
		const bare = word.replace(/^\/|\/$/g, '');
		return SPOTS.find((s) => s === bare) ?? ALIASES[bare];
	};
	const listing = () => [
		`here: ${FILES[here()].name}`,
		`you can walk to: ${SPOTS.filter((s) => s !== here())
			.map((s) => `${s}/`)
			.join('  ')}`,
		`to look at: ${THINGS.join('  ')}`,
		'at the end of the street: the arcade, IRIS. it is open.',
		'behind you: a shutter down across the street. there is no other way out.'
	];
	const out = (lines: string[], more: Partial<Wandered> = {}): Wandered => ({
		ours: true,
		lines,
		...more
	});

	const wade = (to: Spot): Wandered => {
		if (to === here()) {
			// at the arcade's door: in you go
			if (to === 'door')
				return out(['the glass doors slide open. warm air, and music.'], { enter: true });
			return out([`you are at the ${to} already.`], { look: to });
		}
		machine.send({ type: 'wade', to });
		const first = !places.has(to) && to !== 'mouth';
		if (first) places.add(to);
		const unease = first ? UNEASE[places.size - 1] : undefined;
		const where =
			to === 'door'
				? "the arcade's door"
				: to === 'mouth'
					? 'the shut end of the street'
					: `the ${to}`;
		const inviting = to === 'door' ? ['the doors are open. cd arcade again to go in.'] : [];
		return out([`you walk to ${where}.`, ...(unease ? [unease] : []), ...inviting]);
	};
	const shut = (): Wandered => {
		gates++;
		return out([], {
			error: 'no route: the street is shut at this end. (skip goes straight to the city)',
			look: 'shutter'
		});
	};

	return {
		machine,
		get spot() {
			return here();
		},
		/** How often a way out of the street has been tried. */
		get tries() {
			return gates;
		},
		/** A line worth trying next. */
		suggest: (): string => {
			if (!listed && !places.size) return 'ls';
			if (!reads.has(here()) && here() !== 'mouth') return `cat ${FILES[here()].name}`;
			const next = SPOTS.find((s) => s !== here() && s !== 'mouth' && !places.has(s));
			return next === 'door' ? 'cd arcade' : next ? `cd ${next}` : 'cd arcade';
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
					'cd <place>    walk there                 look <thing> turn your head',
					'pwd           where you are              skip         straight to the city'
				]);
			if (name === 'ls') {
				listed = true;
				return out(listing());
			}
			if (name === 'pwd') return out([`/outside/${here()}`]);
			if (name === 'cd' || name === 'go') {
				if (!word || word === '..' || word === '/' || word === '~') return wade('mouth');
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
				const bare = word.replace(/\/$/, '');
				const to: LookId | undefined =
					bare === 'tower' ? 'eye' : bare === 'iris' ? 'arcade' : LOOKS.find((l) => l === bare);
				if (!to)
					return out([], {
						error: 'look: at what? a place, a thing (ls), or the tower'
					});
				const said =
					to === 'eye'
						? 'the top of the tower is lost in cloud. you look away first, without deciding to.'
						: to in SIGHTS
							? SIGHTS[to as Thing]
							: `you look at the ${to}.`;
				return out([said], { look: to });
			}
			return { ours: false, lines: [] };
		}
	};
};
export type Outside = ReturnType<typeof createOutside>;

/** What a half-typed line out in the street is about, so that the head can turn to it. */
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
