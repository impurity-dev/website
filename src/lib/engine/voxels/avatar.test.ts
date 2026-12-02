import { describe, expect, it } from 'vitest';
import { CELL, Kind } from './lattice';
import { avatarCells, type AvatarPose } from './avatar';

const pose = (over: Partial<AvatarPose> = {}): AvatarPose => ({
	at: [10, 5, 20],
	heading: 0,
	phase: 0,
	pace: 0,
	...over
});
const span = (cells: { at: number[] }[], i: number) => {
	const v = cells.map((c) => c.at[i]);
	return Math.max(...v) - Math.min(...v);
};

describe('the visitor’s figure', () => {
	it('is a hooded person of about five cells, with a lit visor, standing on its feet', () => {
		const cells = avatarCells(pose());
		expect(cells.length).toBeGreaterThan(10);
		expect(cells.length).toBeLessThan(40);
		expect(cells.filter((c) => c.kind === Kind.AvatarVisor)).toHaveLength(1);
		expect(span(cells, 1)).toBeGreaterThan(CELL * 3.5);
		expect(span(cells, 1)).toBeLessThan(CELL * 5.5);
		// its feet are at the point it stands on, not under or over it
		expect(Math.min(...cells.map((c) => c.at[1]))).toBeGreaterThan(5);
		expect(Math.min(...cells.map((c) => c.at[1]))).toBeLessThan(5 + CELL);
	});

	it('turns with its heading: the visor is on the side it faces', () => {
		const visor = (heading: number) =>
			avatarCells(pose({ heading })).find((c) => c.kind === Kind.AvatarVisor)!.at;
		const centre = avatarCells(pose()).find((c) => c.kind === Kind.AvatarVisor)!.at;
		expect(visor(0)[2]).toBeGreaterThan(20);
		expect(visor(Math.PI / 2)[0]).toBeGreaterThan(10);
		expect(visor(Math.PI)[2]).toBeLessThan(20);
		expect(Math.abs(visor(0)[0] - centre[0])).toBeLessThan(0.001);
	});

	it('swings its legs against each other as it walks, and holds them still when it stands', () => {
		const legs = (phase: number, pace: number) =>
			avatarCells(pose({ phase, pace })).filter((c) => c.at[1] < 5 + CELL * 2);
		const standing = legs(1, 0).map((c) => c.at[2]);
		expect(new Set(standing.map((z) => z.toFixed(3))).size).toBe(1);
		const walking = legs(Math.PI / 2, 0.6).map((c) => c.at[2]);
		expect(Math.max(...walking) - Math.min(...walking)).toBeGreaterThan(CELL * 0.5);
		// at the other half of the cycle they have swapped
		const other = legs(-Math.PI / 2, 0.6).map((c) => c.at[2]);
		expect(other).not.toEqual(walking);
	});

	it('crouches on a disc when it rides, which goes with it', () => {
		const standing = avatarCells(pose());
		const riding = avatarCells(pose({ riding: true }));
		expect(riding.length).toBeGreaterThan(standing.length + 5);
		expect(riding.filter((c) => c.kind === Kind.Road)).toHaveLength(9);
		const top = (cells: { at: number[] }[]) => Math.max(...cells.map((c) => c.at[1]));
		expect(top(riding.filter((c) => c.kind !== Kind.Road))).toBeLessThan(top(standing));
	});

	it('is not snapped to the lattice, so that it moves smoothly through it', () => {
		const a = avatarCells(pose({ at: [10.1, 5, 20.3] }));
		const b = avatarCells(pose({ at: [10.4, 5, 20.3] }));
		expect(a[0].at[0]).not.toBe(b[0].at[0]);
		expect(Math.abs(b[0].at[0] - a[0].at[0] - 0.3)).toBeLessThan(0.001);
	});
});
