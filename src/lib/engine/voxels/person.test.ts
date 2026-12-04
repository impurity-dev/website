import { describe, expect, it } from 'vitest';
import { PERSON_CUBE, PERSON_HEIGHT, personBlocks, type Person } from './person';
import { Blocks, Material } from './town';

const cubes = (person: Partial<Person>) => {
	const blocks = new Blocks();
	personBlocks(blocks, { at: [0, 0, 0], faces: 'z+', pose: 'stand', seed: 0.5, ...person });
	return blocks.out;
};
const top = (bs: ReturnType<typeof cubes>, m?: number) =>
	Math.max(...bs.filter((b) => m === undefined || b.material === m).map((b) => b.at[1]));

describe('a person', () => {
	it('stands a person’s height, feet on the ground, a face and hair on top', () => {
		const bs = cubes({});
		expect(Math.min(...bs.map((b) => b.at[1]))).toBeCloseTo(PERSON_CUBE / 2);
		expect(top(bs)).toBeCloseTo((PERSON_HEIGHT - 0.5) * PERSON_CUBE);
		expect(top(bs, Material.Hair)).toBe(top(bs));
		expect(bs.some((b) => b.material === Material.Skin)).toBe(true);
		// every cube of one person shares their seed, so they sway as one
		expect(new Set(bs.map((b) => b.seed))).toEqual(new Set([0.5]));
		expect(bs.every((b) => b.size === PERSON_CUBE)).toBe(true);
	});

	it('faces the way it is told, the same shape turned', () => {
		const ahead = (faces: Person['faces']) => {
			const bs = cubes({ faces, pose: 'work' });
			const ladle = bs.find((b) => b.material === Material.Metal)!;
			return [Math.sign(Math.round(ladle.at[0])), Math.sign(Math.round(ladle.at[2]))];
		};
		expect(ahead('z+')).toEqual([expect.any(Number), 1]);
		expect(ahead('z-')[1]).toBe(-1);
		expect(ahead('x+')[0]).toBe(1);
		expect(ahead('x-')[0]).toBe(-1);
		expect(cubes({ faces: 'x+' })).toHaveLength(cubes({ faces: 'z+' }).length);
	});

	it('holds an umbrella over the head, and sits lower', () => {
		const brolly = cubes({ pose: 'umbrella' });
		expect(top(brolly, Material.Brolly)).toBeGreaterThan(top(cubes({})));
		expect(top(cubes({ pose: 'sit', seat: 6 }))).toBeLessThan(top(cubes({})));
	});
});
