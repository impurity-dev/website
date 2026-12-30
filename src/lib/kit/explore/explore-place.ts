/**
 * A place to explore in the shell's words: spots you walk between and things you look at and
 * read. The place is a directory, each spot a directory in it, each thing a file. The street
 * and the arcade are each one of these, written as data (`PlaceDef`); what a typed line does
 * there is worked out here, the same way for every place.
 *
 * A place may have state of its own (`R`: what is in a tray, what you carry) and words of its
 * own (`acts`: `use`, `take`...), each a pure function from the state to what happens.
 *
 * Pure: a place, where you stand, what you have done there, its state and a line in; what
 * happens out (`Response`), with what you have done there and its state after it. Nothing is
 * changed in place.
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
    /** What it is for: the word looking at it offers (`look` unless said). */
    verb?: string;
    /** What working it does, for a thing that only answers (a place's own words may say more). */
    use?: string;
    /** Why it is not taken. */
    keep?: string;
    /** Only there some of the time (the place says when: `present`). */
    appears?: boolean;
    /** Kept out of sight: listed only by `ls -a`. */
    hidden?: boolean;
};

/** Something done in a place that others may want to follow (a sound, the world, the music). */
export type DeedVerb =
    | 'take'
    | 'use'
    | 'play'
    | 'eat'
    | 'drink'
    | 'clear'
    | 'glance'
    | 'strike'
    | 'hit'
    | 'dodge'
    | 'over'
    | 'punch'
    | 'zap'
    | 'wind'
    | 'charge'
    | 'recharge'
    | 'pounce'
    | 'rush'
    | 'swarm'
    | 'block'
    | 'climb'
    | 'aisle';
export type Deed = {
    verb: DeedVerb;
    thing: string;
    detail?: number;
    /** A `zap` that is one pulse from the glove taking many at once, not a beam at one. */
    pulse?: boolean;
};

/** What one of a place's own words did: what is said, and the state after (if it changed). */
export type Outcome<R> = {
    lines: string[];
    error?: string;
    state?: R;
    regard?: string;
    gesture?: Gesture;
    deed?: Deed;
};

/** One of a place's own words: pure, from where you stand, its state and what was named. */
export type Act<S extends string, R> = (ctx: {
    here: S;
    state: R;
    /** The words after the verb. */
    args: readonly string[];
    /** The thing named, if one by that name is there now. */
    thing: Thing<S> | undefined;
}) => Outcome<R>;

/** A way out of the place, taken with `cd`, from one spot; from elsewhere `cd` walks you there. */
type Way<S extends string> = {
    words: readonly string[];
    from: S;
    to: 'enter' | 'leave';
    /** Said as you take it. */
    line: string;
    /** Said as you reach where it starts. */
    near?: string;
};

export type PlaceDef<S extends string, R = undefined> = {
    /** Its name. */
    id: string;
    /** Where it is in the machine's tree: what `pwd` says, and what its full paths start with. */
    root: string;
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
    suggest?: (visit: Visit<S>, here: S, state: R) => string | undefined;
    /** Its own state, as it is when you come in. */
    initial?: R;
    /** Its own words, beyond the shell's (`use`, `take`, `play`, `inv`...). */
    acts?: Readonly<Record<string, Act<S, R>>>;
    /** Whether a thing that comes and goes is there now. */
    present?: (state: R, id: string) => boolean;
    /** How something looks or reads that depends on the state (what you carry, what turned up). */
    describe?: (state: R, id: string, reading: boolean) => readonly string[] | undefined;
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

export type Response<S extends string, R = undefined> = {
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
    /** The place's own state after it. */
    state: R;
    /** Something done, for others to follow. */
    deed?: Deed;
};

/** The words of a line: its name, its flags, its other words. */
const words = (line: string) => {
    const [name = '', ...rest] = line.trim().toLowerCase().split(/\s+/);
    const flags = rest.filter((w) => w.length > 1 && w.startsWith('-'));
    return { name, flags, args: rest.filter((w) => !flags.includes(w)) };
};

/** A name as typed, with any path and trailing slash taken off. */
const bare = (word: string) => word.replace(/\/$/, '').replace(/^.*\//, '');

/** A place whatever its own state: these only read what every place has. */
type AnyPlace<S extends string> = Omit<PlaceDef<S>, 'initial' | 'acts' | 'suggest' | 'present' | 'describe'>;

const spotNamed = <S extends string>(def: AnyPlace<S>, word: string): S | undefined => {
    const name = bare(word.replace(/^\.\//, '')) || word;
    return def.spots.find((s) => s === name) ?? def.aliases?.[word] ?? def.aliases?.[name];
};

const thingNamed = <S extends string>(def: AnyPlace<S>, word: string) => {
    const name = bare(word);
    return def.things.find((t) => t.id === name || t.names?.includes(name));
};

/** A thing as named, if it is there now (one that comes and goes only while it is there). */
const thingHere = <S extends string, R>(def: PlaceDef<S, R>, state: R, word: string) => {
    const thing = thingNamed(def, word);
    return thing && (!thing.appears || def.present?.(state, thing.id)) ? thing : undefined;
};

const called = <S extends string>(def: AnyPlace<S>, spot: S) => def.called?.[spot] ?? `the ${spot}`;

const listing = <S extends string, R>(def: PlaceDef<S, R>, state: R, spot: S, here: S, all: boolean) => {
    const at = def.things
        .filter((t) => t.spot === spot && (all || !t.hidden))
        .filter((t) => !t.appears || def.present?.(state, t.id))
        .map((t) => t.id);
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
const walking = <S extends string, R>(def: PlaceDef<S, R>, here: S, to: S, visit: Visit<S>, state: R): Response<S, R> => {
    if (to === here) return { lines: [`you are at ${called(def, to)} already.`], regard: to, visit, state };
    const first = to !== def.start && !visit.visited.includes(to);
    const visited = first ? [...visit.visited, to] : visit.visited;
    const once = first ? def.firstVisit?.(to, visited.length) : undefined;
    const near = def.ways?.find((w) => w.from === to)?.near;
    return {
        lines: [`you walk to ${called(def, to)}.`, def.views[to], ...(once ? [once] : []), ...(near ? [near] : [])],
        walk: to,
        visit: { ...visit, visited },
        state
    };
};

/**
 * What a line does in a place, standing at `here`; nothing if it is not a word of the place's
 * (it is left to whoever asked).
 */
/** Words that read the machine's own tree when given one of its paths. */
const MACHINE_WORDS = ['ls', 'cat', 'tree', 'find', 'grep'];

/** A full path into the place, or back up out of it, as the place's own word for it. */
const local = <S extends string>(def: AnyPlace<S>, here: S, name: string, word: string) => {
    const path = word.replace(/(?<=.)\/+$/, '');
    const walks = name === 'cd' || name === 'go';
    if (path === def.root) return walks ? def.start : here;
    if (path.startsWith(`${def.root}/`)) return path.slice(def.root.length + 1);
    const above = def.root.slice(0, def.root.lastIndexOf('/'));
    const out = path === above || path.startsWith(`${above}/`);
    return walks && out && def.ways?.some((w) => w.words.includes('..')) ? '..' : word;
};

/** What `ls` shows of a directory the place is under (`/mnt`): the next one down. */
const under = (root: string, word: string) => {
    const path = word.replace(/\/+$/, '');
    return path && root.startsWith(`${path}/`) ? `${root.slice(path.length + 1).split('/')[0]}/` : undefined;
};

export const respond = <S extends string, R>(def: PlaceDef<S, R>, here: S, visit: Visit<S>, line: string, state: R = def.initial as R): Response<S, R> | undefined => {
    const { name, flags, args: typed } = words(line);
    const args = typed.map((w) => local(def, here, name, w));
    const word = args.at(-1) ?? '';
    const say = (lines: string[], more: Partial<Response<S, R>> = {}): Response<S, R> => ({
        lines,
        visit,
        state,
        ...more
    });
    const fail = (error: string, more: Partial<Response<S, R>> = {}) => say([], { error, ...more });
    const below = name === 'ls' ? under(def.root, word) : undefined;
    if (below) return say([below]);
    // a path of the machine (`/home`, `~tyler/...`), not one of this place's: the shell's to answer
    const machine = (w: string) => /^[/~]/.test(w);
    if (MACHINE_WORDS.includes(name) && args.some(machine)) return undefined;
    const act = def.acts?.[name];
    if (act) {
        const done = act({
            here,
            state,
            args,
            thing: args[0] ? thingHere(def, state, args[0]) : undefined
        });
        return say(done.lines, {
            error: done.error,
            state: done.state ?? state,
            regard: done.regard,
            gesture: done.gesture,
            deed: done.deed
        });
    }

    if (name === 'help') return say([...def.help]);
    if (def.quit?.words.includes(name)) return say([def.quit.line], { way: 'leave' });
    if (name === 'pwd') return say([`${def.root}/${here}`]);
    if (name === 'ls') {
        const spot = word ? spotNamed(def, word) : here;
        if (!spot) return fail(`ls: ${word}: no such spot (try ls)`);
        return say(
            listing(
                def,
                state,
                spot,
                here,
                flags.some((f) => f.includes('a'))
            ),
            {
                visit: { ...visit, listed: true },
                gesture: spot === here ? 'sweep' : undefined
            }
        );
    }
    if (name === 'cd' || name === 'go') {
        if (!word) return walking(def, here, def.start, visit, state);
        const way = def.ways?.find((w) => w.words.includes(bare(word) || word) || w.words.includes(word.split('/')[0]));
        if (way) return here === way.from ? say([way.line], { way: way.to }) : walking(def, here, way.from, visit, state);
        const spot = spotNamed(def, word) ?? thingNamed(def, word)?.spot;
        if (spot) return walking(def, here, spot, visit, state);
        if (def.shut?.test.test(word))
            return fail(def.shut.error, {
                regard: def.shut.aim,
                visit: { ...visit, refused: visit.refused + 1 }
            });
        return fail(`${name}: ${word}: nowhere by that name here (try ls)`);
    }
    if (name === 'look') {
        if (!word) return say([def.views[here]], { gesture: 'sweep' });
        const named = thingNamed(def, word);
        // what you carry, or what has turned up, looks as the state says
        const told = def.describe?.(state, bare(word), false);
        if (told) return say([...told], { regard: named ? (named.aim ?? named.id) : undefined });
        const thing = thingHere(def, state, word);
        if (thing) return say([thing.look], { regard: thing.aim ?? thing.id });
        const spot = spotNamed(def, word);
        if (spot) return say([def.views[spot]], { regard: spot });
        return fail(`look: ${word}: nothing by that name here (try ls)`);
    }
    if (name === 'cat') {
        const thing = thingHere(def, state, word);
        const told = def.describe?.(state, bare(word), true);
        // what you carry is read wherever you are
        if (told && (!thing || !thing.spot || thing.spot === here || thing.appears)) return say([...told], { regard: thing ? (thing.aim ?? thing.id) : undefined });
        if (!thing) return fail(`cat: ${word || '?'}: nothing by that name here (try ls)`);
        const regard = thing.aim ?? thing.id;
        if (thing.spot && thing.spot !== here) return fail(`cat: too far to read. cd ${thing.spot} first.`, { regard });
        if (!thing.text && !told) return fail(`cat: nothing is written on the ${thing.id}.`, { regard });
        return say([...(told ?? thing.text ?? [])], {
            regard,
            visit: visit.read.includes(thing.id) ? visit : { ...visit, read: [...visit.read, thing.id] }
        });
    }
    return undefined;
};

/** The names a line could be about, for the head to turn to as it is typed. */
const NAMED = /^\s*(?:cd|go|look|cat|use|take|get|play)\s+([a-z.-]+)\/?(?:\s+\d+)?\s*$/i;

/**
 * What a half-typed line is about, if it can only be one thing: its name (`<place>:<aim>`)
 * and how sure the typing is.
 */
export const facing = <S extends string>(def: AnyPlace<S>, line: string) => {
    const found = NAMED.exec(line);
    if (!found) return undefined;
    const typed = found[1].toLowerCase();
    const names = [...new Set([...def.spots, ...def.things.filter((t) => !t.hidden).flatMap((t) => [t.id, ...(t.names ?? [])])])];
    const matches = names.filter((name) => name.startsWith(typed));
    if (matches.length !== 1) return undefined;
    const thing = thingNamed(def, matches[0]);
    const aim = thing ? (thing.aim ?? thing.id) : matches[0];
    return {
        what: `${def.id}:${aim}`,
        strength: 0.4 + 0.6 * Math.min(1, typed.length / matches[0].length)
    };
};
