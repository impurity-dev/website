import { describe, expect, it } from 'vitest';
import { Material } from '$lib/engine/voxels/town';
import { inWreck, LEGS, RUN_PACE, RUNS } from './chase';
import { STREET_FEET, streetPoint } from './layout';
import {
	LOOK_AHEAD,
	LOOK_PAST,
	liftIn,
	lengthsOf,
	moveOn,
	movesOf,
	parkourAt,
	PARKOUR,
	pointsOf,
	runSeconds,
	stretchAt,
	stretchRates,
	stretchSeconds
} from './moves';
import { streetBlocks } from './street';
import { TRAIN } from './train';

/** What stands in the street, `[u, y, s]`, the train aside (it is carried by its shader). */
const CARRIED = new Set<number>(
	Object.entries(Material)
		.filter(([name]) => name.startsWith('Train') || name === 'TailLight' || name === 'Portal')
		.map(([, id]) => id)
);
const solids = streetBlocks().filter((b) => !CARRIED.has(b.material));
const at = (word: string, i: number) => {
	const [u, s, lift = 0] = RUNS[word][i];
	return { u, s, feet: STREET_FEET + lift };
};
/** Solids whose top is just under the feet at a point (within `near` across). */
const under = (word: string, i: number, near = 0.6) => {
	const { u, s, feet } = at(word, i);
	return solids.filter(
		(b) =>
			Math.abs(b.at[0] - u) <= near + b.size / 2 &&
			Math.abs(b.at[2] - s) <= near + b.size / 2 &&
			Math.abs(b.at[1] + b.size / 2 - (feet - 0.35)) <= 0.6
	);
};

describe('the moves of the chase', () => {
	it('puts each move on a way of the chase, over a thing it names', () => {
		const words = LEGS.flatMap((leg) => [
			...Object.keys(leg.ways),
			...Object.keys(leg.tools ?? {})
		]);
		for (const [word, moves] of Object.entries(PARKOUR)) {
			expect(words).toContain(word);
			for (const move of moves) {
				expect(move.over.length).toBeGreaterThan(4);
				expect(move.at + (move.span ?? 1)).toBeLessThan(RUNS[word].length);
			}
		}
	});

	it('vaults onto something solid, from right in front of it', () => {
		for (const [word, moves] of Object.entries(PARKOUR))
			for (const move of moves.filter((m) => m.kind === 'vault')) {
				const top = at(word, move.at + 1);
				const start = at(word, move.at);
				// what is vaulted: solid under the top of the vault, standing over the ground
				const thing = solids.filter(
					(b) =>
						Math.abs(b.at[0] - top.u) <= 1 &&
						Math.abs(b.at[2] - top.s) <= 1 &&
						b.at[1] + b.size / 2 <= top.feet &&
						b.at[1] + b.size / 2 >= top.feet - 0.9 &&
						b.at[1] > start.feet - 0.35
				);
				expect(thing.length, `${word}: nothing to vault`).toBeGreaterThan(0);
				// set off close to it, not metres short
				const near = Math.min(
					...thing.map((b) => Math.hypot(b.at[0] - start.u, b.at[2] - start.s) - b.size / 2)
				);
				expect(near, `${word}: vaulted from ${near} away`).toBeLessThan(1.7);
			}
	});

	it('comes down from a drop on the ground', () => {
		for (const [word, moves] of Object.entries(PARKOUR))
			for (const move of moves.filter((m) => m.kind === 'drop'))
				expect(under(word, move.at + 1).length, `${word}: lands on nothing`).toBeGreaterThan(0);
	});

	it('leaps onto the nose of the falling car, and swings over the stall', () => {
		expect(moveOn('train', 1)?.kind).toBe('leap');
		expect(RUNS.train[2]).toEqual(inWreck(TRAIN.car - 1.5));
		const swing = PARKOUR.swing[0];
		const arc = RUNS.swing.slice(swing.at, swing.at + (swing.span ?? 1) + 1);
		const high = arc.reduce((a, b) => ((b[2] ?? 0) > (a[2] ?? 0) ? b : a));
		// the stall's awning is under the top of the arc
		const below = solids.filter(
			(b) =>
				Math.abs(b.at[0] - high[0]) < 3 &&
				Math.abs(b.at[2] - high[1]) < 3 &&
				b.at[1] > STREET_FEET + 1 &&
				b.at[1] < STREET_FEET + (high[2] ?? 0)
		);
		expect(below.length).toBeGreaterThan(0);
	});

	it('runs stairs and the street, and leaves nothing unnamed', () => {
		expect(movesOf('gantry')).not.toContain('climb');
		expect(movesOf('door')).not.toContain('climb');
		expect(movesOf('gantry')).not.toContain('slide');
		expect(new Set(movesOf('awnings'))).toEqual(new Set(['run']));
		expect(movesOf('stairs')).toEqual(['run', 'vault', 'drop', 'run', 'run', 'run']);
		expect(movesOf('swing')).toEqual(['swing', 'swing', 'swing', 'swing', 'swing', 'drop']);
		for (const leg of LEGS)
			for (const word of [...Object.keys(leg.ways), ...Object.keys(leg.tools ?? {})])
				expect(movesOf(word)).toHaveLength(RUNS[word].length - 1);
	});

	it('gives a move its own time, the feet slowing to it, and counts it in the run', () => {
		for (const [word, moves] of Object.entries(PARKOUR)) {
			const seconds = stretchSeconds(word);
			const rates = stretchRates(word);
			for (const move of moves) {
				const span = seconds.slice(move.at, move.at + (move.span ?? 1));
				expect(span.reduce((a, b) => a + b, 0)).toBeCloseTo(move.seconds, 6);
				for (let i = move.at; i < move.at + (move.span ?? 1); i++) expect(rates[i]).toBeLessThan(1);
			}
			expect(runSeconds(word)).toBeCloseTo(
				seconds.reduce((a, b) => a + b, 0),
				6
			);
		}
		// a way with no moves runs at the chase's pace all along
		const plain = lengthsOf('awnings').reduce((a, b) => a + b, 0) / RUN_PACE;
		expect(runSeconds('awnings')).toBeCloseTo(plain, 6);
		expect(new Set(stretchRates('awnings'))).toEqual(new Set([1]));
	});

	it('carries the eyes over a move on its own path', () => {
		// a vault is up early, then on
		expect(liftIn('vault', 0.3, 2.25, 2)).toBeGreaterThan(0.4);
		// a leap arcs over the line, highest in the middle
		expect(liftIn('leap', 0.5, 0, 7)).toBeGreaterThan(liftIn('leap', 0.2, 0, 7));
		expect(liftIn('leap', 0, 0, 7)).toBe(0);
		// a drop stays up, then falls fast: over the line all the way
		expect(liftIn('drop', 0.5, -18, 6)).toBeGreaterThan(4);
		expect(liftIn('drop', 1, -18, 6)).toBeCloseTo(0);
		// a slide goes low
		expect(liftIn('slide', 0.5, 0, 6)).toBeLessThan(-0.9);
	});

	it('looks at what is coming before it gets there, and where it lands as it goes', () => {
		const points = pointsOf('jump');
		const vault = PARKOUR.jump[0];
		const start = points[vault.at];
		const from = points[vault.at - 1];
		const k = 2 / Math.hypot(start[0] - from[0], start[2] - from[2]);
		const close: [number, number, number] = [
			start[0] + (from[0] - start[0]) * k,
			start[1],
			start[2] + (from[2] - start[2]) * k
		];
		// the start of the way is further from the fence than it is looked ahead
		const ahead = lengthsOf('jump')
			.slice(0, vault.at)
			.reduce((a, b) => a + b, 0);
		expect(ahead).toBeGreaterThan(LOOK_AHEAD);
		const far = parkourAt('jump', points[0], 0);
		const near = parkourAt('jump', close, vault.at - 1);
		expect(far.weight).toBe(0);
		expect(near.weight).toBeGreaterThan(0.2);
		expect(near.look).toEqual(points[vault.at + 1]);
		// over the fence: on its path, looking where it lands
		const over = parkourAt('jump', points[vault.at], vault.at);
		expect(over.move?.kind).toBe('vault');
		const top = points[vault.at + 1];
		expect(over.look![1]).toBe(top[1]);
		// a little past where it comes down, not straight down at the feet
		const beyond = Math.hypot(over.look![0] - top[0], over.look![2] - top[2]);
		expect(beyond).toBeCloseTo(LOOK_PAST);
		const drop = parkourAt('jump', points[vault.at + 1], vault.at + 1);
		expect(
			Math.hypot(drop.look![0] - points[vault.at + 2][0], drop.look![2] - points[vault.at + 2][2])
		).toBeCloseTo(LOOK_PAST);
	});

	it('knows which stretch the feet are on, and never goes back', () => {
		const marks = RUNS.jump;
		const on = (i: number, t: number) => {
			const [a, b] = [marks[i], marks[i + 1]];
			const lerp = (k: number) => (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t;
			return streetPoint(lerp(1), lerp(0), STREET_FEET + lerp(2));
		};
		expect(stretchAt('jump', on(0, 0.5))).toBe(0);
		expect(stretchAt('jump', on(2, 0.5))).toBe(2);
		expect(stretchAt('jump', on(0, 0.5), 3)).toBe(3);
	});
});
