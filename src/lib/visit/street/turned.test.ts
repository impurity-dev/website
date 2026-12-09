import { describe, expect, it } from 'vitest';
import { figureMatrices, swapAt, type Stance } from '$lib/engine/voxels/figures';
import { dressed, personFigure } from '$lib/engine/voxels/person';
import { FOLK } from '$lib/engine/voxels/town';
import { turnedAt, turnedFigure, TURNING, watching, writhe } from './turned';
import { PEOPLE } from './people';

const look = dressed(0.4);
const figure = turnedFigure(personFigure(look), look);
const stance: Stance = { at: [0, 0, 0], facing: [1, 0] };

/** Which parts are drawn, and with what material. */
const drawn = (turn?: number) => {
	const out = figureMatrices([figure], [{ ...stance, turn }]);
	return figure.parts.flatMap((part, i) =>
		out[i * 16 + 15] ? [{ part, material: out[i * 16 + 11] }] : []
	);
};

describe('the people turning', () => {
	it('shows a person until they turn, then what they become', () => {
		expect(drawn().length).toBe(personFigure(look).parts.length);
		expect(drawn().some((d) => d.part.form === 'monster')).toBe(false);
		expect(drawn(1).some((d) => d.part.form === 'human')).toBe(false);
		expect(drawn(1).some((d) => d.part.form === 'monster')).toBe(true);
	});

	it('lights the eyes of one who has them on you, and only then', () => {
		const eyes = (turn?: number) => drawn(turn).filter((d) => d.part.form === 'stare').length;
		expect(eyes()).toBe(0);
		expect(eyes(0)).toBe(2);
		expect(eyes(1)).toBe(0);
	});

	it('goes over a few cubes at a time', () => {
		const half = drawn(0.5);
		expect(half.some((d) => d.part.form === 'human')).toBe(true);
		expect(half.some((d) => d.part.form === 'monster')).toBe(true);
		for (let i = 0; i < 200; i++) expect(swapAt(i)).toBeLessThan(1);
	});

	it('marks one who is turning for the shader, even before a cube has changed', () => {
		expect(drawn().every((d) => d.material < FOLK)).toBe(true);
		expect(drawn(0).every((d) => d.material >= FOLK)).toBe(true);
	});

	it('turns each in their own moment, and at once under reduced motion', () => {
		expect(turnedAt(0.5, undefined).turn).toBe(0);
		expect(turnedAt(1, 0.1).turn).toBe(0);
		expect(turnedAt(0, 0.8).glitch).toBeGreaterThan(0.9);
		expect(turnedAt(1, TURNING.spread + TURNING.seconds).turn).toBe(1);
		expect(turnedAt(1, 0, true)).toEqual({ turn: 1, glitch: 0 });
	});

	it('gives every joint of a tentacle its own bend', () => {
		expect(writhe(figure, [], 1, 0.3)).toHaveLength(figure.joints.length);
	});

	it('turns heads to you, and bodies after unless they sit', () => {
		for (const person of PEOPLE) {
			const behind = watching(person, stance, [0, 10], 1);
			const neck = behind.angles!.at(-1)!;
			if (person.pose === 'sit') expect(neck).toBeCloseTo(1.4);
			else {
				expect(behind.facing[1]).toBeCloseTo(1);
				expect(neck).toBeCloseTo(0);
			}
		}
	});
});
