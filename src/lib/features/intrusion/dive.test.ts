import { describe, expect, it } from 'vitest';
import { COVERED, DIVE, diveAt } from './dive';

const at = (t: number) => diveAt(t);

describe('the dive through the screen', () => {
	it('opens from the screen and has eaten the room by the time it is covered', () => {
		expect(at(0).open).toBe(0);
		expect(at(COVERED).open).toBe(1);
		expect(at(COVERED).alpha).toBe(1);
	});

	it('turns from falling text, to waves, to voxels, in that order', () => {
		const lead = (t: number) => {
			const { matrix, wave, voxel } = at(t);
			return matrix >= wave && matrix >= voxel ? 'matrix' : wave >= voxel ? 'wave' : 'voxel';
		};
		const seen: string[] = [];
		for (let t = 0; t < DIVE.total; t += 0.05) if (seen.at(-1) !== lead(t)) seen.push(lead(t));
		expect(seen).toEqual(['matrix', 'wave', 'voxel']);
	});

	it('thins away to leave the world, and ends', () => {
		expect(at(DIVE.total - 1.2).alpha).toBe(1);
		expect(at(DIVE.total).alpha).toBe(0);
		expect(at(DIVE.total).done).toBe(true);
		expect(at(DIVE.total - 0.1).done).toBe(false);
	});

	it('never jumps from one frame to the next', () => {
		for (let t = 1 / 60; t < DIVE.total; t += 1 / 60) {
			const [a, b] = [at(t - 1 / 60), at(t)];
			for (const k of ['open', 'matrix', 'wave', 'voxel', 'alpha'] as const)
				expect(Math.abs(b[k] - a[k]), `${k} at ${t}`).toBeLessThan(0.1);
		}
	});

	it('is a short fade where less motion is asked for', () => {
		expect(diveAt(0, true)).toMatchObject({ speed: 0, alpha: 1, done: false });
		expect(diveAt(DIVE.reduced, true)).toMatchObject({ alpha: 0, done: true });
	});
});
