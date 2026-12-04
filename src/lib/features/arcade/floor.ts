/**
 * The arcade's floor: where you stand in it, and what the shell's words do there. A machine
 * with a state per spot (`at:<spot>`); walking from one to another is a move between them.
 * Leaving is back through the doors to the street (`cd ..` at the door, `exit`, `leave`).
 *
 * Pure: a line in, what is said and where you are out. Words it has no use for are left to
 * whoever asked (`ours: false`).
 */
import { Machine, type StateDef } from '$lib/core/machine';
import { findThing, SPOT_LOOKS, SPOTS, THINGS, thingsAt, type Spot } from './room';

type Input = { type: 'walk'; to: Spot };

export type Heard = {
	/** Whether this was a word of the arcade's at all. */
	ours: boolean;
	lines: string[];
	error?: string;
	/** Back out through the doors. */
	left?: boolean;
	/** Turn the head to this thing. */
	look?: string;
};

/** Words that mean the street outside. */
const OUT = ['..', 'street', '~', '/', 'out'];

export const createFloor = () => {
	const states = Object.fromEntries(
		SPOTS.map((spot): [Spot, StateDef<Spot, Input>] => [
			spot,
			{
				to: SPOTS.filter((other) => other !== spot),
				on: { walk: ({ to }) => (to === spot ? undefined : to) }
			}
		])
	) as Record<Spot, StateDef<Spot, Input>>;
	const machine = new Machine<Spot, Input>({ id: 'floor', initial: 'door', states });

	const here = (): Spot => (machine.running ? machine.state : 'door');
	const out = (lines: string[], more: Partial<Heard> = {}): Heard => ({
		ours: true,
		lines,
		...more
	});
	const spotNamed = (word: string) => SPOTS.find((s) => s === word.replace(/^\.?\/|\/$/g, ''));
	const listing = (spot: Spot) => [
		...thingsAt(spot).map((t) => t.id),
		...(spot === here()
			? [
					`other spots: ${SPOTS.filter((s) => s !== spot)
						.map((s) => `${s}/`)
						.join('  ')}`
				]
			: [])
	];

	const walk = (to: Spot): Heard => {
		if (to === here()) return out([`you are at the ${to} already.`]);
		machine.send({ type: 'walk', to });
		return out([`you walk over to the ${to}.`, SPOT_LOOKS[to]]);
	};

	return {
		machine,
		get spot() {
			return here();
		},
		start: () => machine.start(),
		stop: () => machine.stop(),
		path: () => machine.path(),
		offer: (input: Input) => machine.offer(input),
		hear: (line: string): Heard => {
			const [name = '', ...rest] = line.trim().toLowerCase().split(/\s+/);
			const word = rest.at(-1) ?? '';
			if (name === 'help')
				return out([
					'ls [spot]     what is here (or there)   cd <spot>    walk there',
					'look [thing]  look about, or at a thing  cat <thing>  read what is on it',
					'pwd           where you are              cd ..        back out to the street'
				]);
			if (name === 'exit' || name === 'leave')
				return out(['you push back out through the doors.'], { left: true });
			if (name === 'pwd') return out([`/arcade/${here()}`]);
			if (name === 'ls') {
				const spot = word ? spotNamed(word) : here();
				if (!spot) return out([], { error: `ls: ${word}: no such spot (try ls)` });
				return out(listing(spot));
			}
			if (name === 'cd' || name === 'go') {
				if (!word || word === 'door' || word === 'arcade') return walk('door');
				if (OUT.includes(word)) {
					if (here() === 'door')
						return out(['you push back out through the doors.'], { left: true });
					return walk('door');
				}
				const spot = spotNamed(word);
				if (spot) return walk(spot);
				const thing = findThing(word);
				if (thing) return walk(thing.spot);
				return out([], { error: `${name}: ${word}: nowhere by that name in here (try ls)` });
			}
			if (name === 'look') {
				if (!word) return out([SPOT_LOOKS[here()]]);
				// a thing named like its spot (the claw, the booth) is the thing
				const thing = findThing(word.replace(/\/$/, ''));
				const spot = spotNamed(word);
				if (spot && !thing) return out([SPOT_LOOKS[spot]]);
				if (!thing)
					return out([], { error: `look: ${word}: nothing by that name in here (try ls)` });
				return out([thing.look], { look: thing.id });
			}
			if (name === 'cat') {
				const thing = findThing(word.replace(/^.*\//, ''));
				if (!thing) return out([], { error: `cat: ${word || '?'}: nothing by that name in here` });
				if (thing.spot !== here())
					return out([], {
						error: `cat: too far to read. cd ${thing.spot} first.`,
						look: thing.id
					});
				return out(thing.text ?? [`nothing is written on the ${thing.id}.`], { look: thing.id });
			}
			return { ours: false, lines: [] };
		}
	};
};
export type Floor = ReturnType<typeof createFloor>;

/** What a half-typed line in the arcade is about, so that the head can turn to it. */
export const facingInside = (line: string) => {
	const found = /^\s*(?:cd|go|look|cat)\s+([a-z-]+)\/?\s*$/i.exec(line);
	if (!found) return undefined;
	const typed = found[1].toLowerCase();
	const names = [...new Set([...SPOTS, ...THINGS.map((t) => t.id)])];
	const matches = names.filter((name) => name.startsWith(typed));
	if (matches.length !== 1) return undefined;
	return {
		what: `arcade:${matches[0]}`,
		strength: 0.4 + 0.6 * Math.min(1, typed.length / matches[0].length)
	};
};
