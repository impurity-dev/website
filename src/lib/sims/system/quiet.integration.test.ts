import { expect } from 'vitest';
import { describeIntegration, integration } from '#lib/_test/integration';
import { disagreements } from '#lib/sims/system/ops/audit';
import { City } from './city';

describeIntegration('forty quiet minutes', () => {
    integration('raise no alert at all, and every copy agrees at the end', () => {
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
        expect(disagreements(city, [...city.of('graph'), ...city.of('search'), ...city.of('mirror')])).toEqual([]);
    });
});
