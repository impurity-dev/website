import { describe, expect, it } from 'vitest';
import { DOWN_SECONDS, DRONE_COUNT, Fleet } from './fleet';

describe('Fleet', () => {
	it('starts with every drone flying', () => {
		expect(new Fleet().status()).toEqual(Array(DRONE_COUNT).fill(0));
	});

	it('keeps a killed drone down until the system restarts it', () => {
		const fleet = new Fleet();
		expect(fleet.kill(1)).toBe(true);
		fleet.tick(DOWN_SECONDS - 1);
		expect(fleet.remaining(1)).toBeCloseTo(1);
		fleet.tick(5);
		expect(fleet.remaining(1)).toBe(0);
	});

	it('cannot kill what is not there, or twice', () => {
		const fleet = new Fleet();
		expect(fleet.kill(DRONE_COUNT)).toBe(false);
		expect(fleet.kill(-1)).toBe(false);
		fleet.kill(0);
		expect(fleet.kill(0)).toBe(false);
	});
});
