/**
 * A place to explore in the shell's words: spots you walk between and things you look at and
 * read. The place is a directory, each spot a directory in it, each thing a file. The street
 * and the arcade are each one of these, written as data (`PlaceDef`); what a typed line does
 * there is worked out here, the same way for every place.
 *
 * Pure: a place, where you stand, what you have done there and a line in; what happens out
 * (`Response`), with what you have done there after it. Nothing is changed in place.
 */

/** How the head moves with what was done (a gesture of the built set). */
export type Gesture = 'take' | 'work' | 'sweep';

export type Thing<S extends string> = {
	id: string;
	/** Where it is: walked to with `cd`, read only from there. None: seen from anywhere. */
	spot?: S;
	/** Other names it answers to. */
	names?: readonly string[];
	/** What it looks like. */
	look: string;
	/** What is written on it, if anything (`cat`). */
	text?: readonly string[];
	/** What the head turns to for it, if not the thing itself (a file turns it to its spot). */
	aim?: string;
};

/** A way out of the place, taken with `cd`, from one spot; from elsewhere `cd` walks you there. */
export type Way<S extends string> = {
	words: readonly string[];
	from: S;
	to: 'enter' | 'leave';
	/** Said as you take it. */
	line: string;
	/** Said as you reach where it starts. */
	near?: string;
};

export type PlaceDef<S extends string> = {
	/** Its name, and the root of `pwd`. */
	id: string;
	spots: readonly S[];
	start: S;
	/** How each spot is called in a sentence ("the stall"), if not "the <spot>". */
	called?: Partial<Record<S, string>>;
	/** Each spot taken in as a whole. */
	views: Record<S, string>;
	things: readonly Thing<S>[];
	/** Other words for spots (`..`, `~`), and for where a thing is. */
	aliases?: Readonly<Record<string, S>>;
	ways?: readonly Way<S>[];
	/** Words that leave from anywhere (`exit`). */
	quit?: { words: readonly string[]; line: string };
	/** Somewhere named that cannot be reached from here: what is said, and what to look at. */
	shut?: { test: RegExp; error: string; aim?: string };
	help: readonly string[];
	/** Said at the end of `ls`. */
	notes?: readonly string[];
	/** Said on reaching a spot for the first time (`count`: how many have been reached so far). */
	firstVisit?: (spot: S, count: number) => string | undefined;
	/** A line worth trying next. */
	suggest?: (visit: Visit<S>, here: S) => string | undefined;
};

/** What has been done in a place this time: plain data. */
export type Visit<S extends string> = {
	/** Spots reached, other than the start, in the order reached. */
	visited: readonly S[];
	/** Things read. */
	read: readonly string[];
	listed: boolean;
	/** Ways out tried that are shut. */
	refused: number;
};

export const freshVisit = <S extends string>(): Visit<S> => ({
	visited: [],
	read: [],
	listed: false,
	refused: 0
});

export type Response<S extends string> = {
	lines: string[];
	error?: string;
	/** Walk there. */
	walk?: S;
	/** Turn the head to this (a thing, a spot, or what a thing aims at). */
	regard?: string;
	gesture?: Gesture;
	/** Out of the place. */
	way?: 'enter' | 'leave';
	visit: Visit<S>;
};

/** The words of a line: its name, its flags, its other words. */
const words = (line: string) => {
	const [name = '', ...rest] = line.trim().toLowerCase().split(/\s+/);
	const flags = rest.filter((w) => w.length > 1 && w.startsWith('-'));
	return { name, flags, args: rest.filter((w) => !flags.includes(w)) };
};

/** A name as typed, with any path and trailing slash taken off. */
const bare = (word: string) => word.replace(/\/$/, '').replace(/^.*\//, '');

export const spotNamed = <S extends string>(def: PlaceDef<S>, word: string): S | undefined => {
	const name = bare(word.replace(/^\.\//, '')) || word;
	return def.spots.find((s) => s === name) ?? def.aliases?.[word] ?? def.aliases?.[name];
};

export const thingNamed = <S extends string>(def: PlaceDef<S>, word: string) => {
	const name = bare(word);
	return def.things.find((t) => t.id === name || t.names?.includes(name));
};

const called = <S extends string>(def: PlaceDef<S>, spot: S) => def.called?.[spot] ?? `the ${spot}`;

const listing = <S extends string>(def: PlaceDef<S>, spot: S, here: S) => {
	const at = def.things.filter((t) => t.spot === spot).map((t) => t.id);
	if (spot !== here) return at.length ? at : [`nothing to see at ${called(def, spot)}.`];
	const around = def.things.filter((t) => !t.spot).map((t) => t.id);
	return [
		...(at.length ? [`here: ${at.join('  ')}`] : []),
		`walk to: ${def.spots
			.filter((s) => s !== here)
			.map((s) => `${s}/`)
			.join('  ')}`,
		...(around.length ? [`look at: ${around.join('  ')}`] : []),
		...(def.notes ?? [])
	];
};

/** A walk to a spot: what is said on the way, and what you have done there after it. */
const walking = <S extends string>(
	def: PlaceDef<S>,
	here: S,
	to: S,
	visit: Visit<S>
): Response<S> => {
	if (to === here) return { lines: [`you are at ${called(def, to)} already.`], regard: to, visit };
	const first = to !== def.start && !visit.visited.includes(to);
	const visited = first ? [...visit.visited, to] : visit.visited;
	const once = first ? def.firstVisit?.(to, visited.length) : undefined;
	const near = def.ways?.find((w) => w.from === to)?.near;
	return {
		lines: [
			`you walk to ${called(def, to)}.`,
			def.views[to],
			...(once ? [once] : []),
			...(near ? [near] : [])
		],
		walk: to,
		visit: { ...visit, visited }
	};
};

/**
 * What a line does in a place, standing at `here`; nothing if it is not a word of the place's
 * (it is left to whoever asked).
 */
export const respond = <S extends string>(
	def: PlaceDef<S>,
	here: S,
	visit: Visit<S>,
	line: string
): Response<S> | undefined => {
	const { name, args } = words(line);
	const word = args.at(-1) ?? '';
	const say = (lines: string[], more: Partial<Response<S>> = {}): Response<S> => ({
		lines,
		visit,
		...more
	});
	const fail = (error: string, more: Partial<Response<S>> = {}) => say([], { error, ...more });

	if (name === 'help') return say([...def.help]);
	if (def.quit?.words.includes(name)) return say([def.quit.line], { way: 'leave' });
	if (name === 'pwd') return say([`/${def.id}/${here}`]);
	if (name === 'ls') {
		const spot = word ? spotNamed(def, word) : here;
		if (!spot) return fail(`ls: ${word}: no such spot (try ls)`);
		return say(listing(def, spot, here), {
			visit: { ...visit, listed: true },
			gesture: spot === here ? 'sweep' : undefined
		});
	}
	if (name === 'cd' || name === 'go') {
		if (!word) return walking(def, here, def.start, visit);
		const way = def.ways?.find((w) => w.words.includes(bare(word) || word));
		if (way)
			return here === way.from
				? say([way.line], { way: way.to })
				: walking(def, here, way.from, visit);
		const spot = spotNamed(def, word) ?? thingNamed(def, word)?.spot;
		if (spot) return walking(def, here, spot, visit);
		if (def.shut?.test.test(word))
			return fail(def.shut.error, {
				regard: def.shut.aim,
				visit: { ...visit, refused: visit.refused + 1 }
			});
		return fail(`${name}: ${word}: nowhere by that name here (try ls)`);
	}
	if (name === 'look') {
		if (!word) return say([def.views[here]], { gesture: 'sweep' });
		const thing = thingNamed(def, word);
		if (thing) return say([thing.look], { regard: thing.aim ?? thing.id });
		const spot = spotNamed(def, word);
		if (spot) return say([def.views[spot]], { regard: spot });
		return fail(`look: ${word}: nothing by that name here (try ls)`);
	}
	if (name === 'cat') {
		const thing = thingNamed(def, word);
		if (!thing) return fail(`cat: ${word || '?'}: nothing by that name here (try ls)`);
		const regard = thing.aim ?? thing.id;
		if (!thing.text) return fail(`cat: nothing is written on the ${thing.id}.`, { regard });
		if (thing.spot && thing.spot !== here)
			return fail(`cat: too far to read. cd ${thing.spot} first.`, { regard });
		return say([...thing.text], {
			regard,
			visit: visit.read.includes(thing.id) ? visit : { ...visit, read: [...visit.read, thing.id] }
		});
	}
	return undefined;
};

/** The names a line could be about, for the head to turn to as it is typed. */
const NAMED = /^\s*(?:cd|go|look|cat)\s+([a-z.-]+)\/?\s*$/i;

/**
 * What a half-typed line is about, if it can only be one thing: its name (`<place>:<aim>`)
 * and how sure the typing is.
 */
export const facing = <S extends string>(def: PlaceDef<S>, line: string) => {
	const found = NAMED.exec(line);
	if (!found) return undefined;
	const typed = found[1].toLowerCase();
	const names = [
		...new Set([...def.spots, ...def.things.flatMap((t) => [t.id, ...(t.names ?? [])])])
	];
	const matches = names.filter((name) => name.startsWith(typed));
	if (matches.length !== 1) return undefined;
	const thing = thingNamed(def, matches[0]);
	const aim = thing ? (thing.aim ?? thing.id) : matches[0];
	return {
		what: `${def.id}:${aim}`,
		strength: 0.4 + 0.6 * Math.min(1, typed.length / matches[0].length)
	};
};
