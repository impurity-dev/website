import { describe, expect, it } from 'vitest';
import { disagreements } from './audit';
import { City } from './city';

describe('forty quiet minutes', () => {
	it('raise no alert at all, and every copy agrees at the end', { timeout: 120_000 }, () => {
		const city = new City({ seed: 21 });
		const seen = new Set<string>();
		for (let tenSeconds = 0; tenSeconds < 240; tenSeconds++) {
			city.run(10_000);
			city.alerts.forEach((a) => seen.add(a.text));
		}
		expect([...seen]).toEqual([]);
		expect(city.env.metrics.failed).toBe(0);
		expect(city.env.metrics.limited).toBe(0);
		city.workload.rate = 0;
		city.run(40_000);
		expect([...city.env.safety.broken]).toEqual([]);
		expect(
			disagreements(city, [...city.of('graph'), ...city.of('search'), ...city.of('mirror')])
		).toEqual([]);
	});
});
