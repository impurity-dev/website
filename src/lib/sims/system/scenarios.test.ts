import { describe, expect, it } from 'vitest';
import { MACHINES } from '#lib/sims/topology';
import { City } from './city';
import { WORKERS } from './services/fleet/orchestrator';
import { busiest, SCENARIOS, ScenarioRun } from './scenarios';

const settled = (seed = 1) => {
    const city = new City({ seed });
    city.run(8000);
    return city;
};

describe('SCENARIOS', () => {
    it('has each its own id, a title and a summary, in one of the two labs', () => {
        expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length);
        for (const s of SCENARIOS) {
            expect(s.title.length, s.id).toBeGreaterThan(0);
            expect(s.summary.length, s.id).toBeGreaterThan(0);
            expect(['platform', 'pipeline']).toContain(s.lab);
        }
    });

    it('lists the steps of each in time order, each with something to watch for', () => {
        for (const s of SCENARIOS) {
            expect(s.steps.length, s.id).toBeGreaterThan(0);
            expect(s.steps[0].at, s.id).toBe(0);
            expect(
                s.steps.every((step, i) => i === 0 || step.at >= s.steps[i - 1].at),
                s.id
            ).toBe(true);
            expect(s.steps.every((step) => step.note.length > 0)).toBe(true);
        }
    });

    it('has some scenarios in each lab', () => {
        expect(SCENARIOS.filter((s) => s.lab === 'platform').length).toBeGreaterThan(0);
        expect(SCENARIOS.filter((s) => s.lab === 'pipeline').length).toBeGreaterThan(0);
    });

    it('plays the first step of every scenario against a settled city without trouble, logging its start', () => {
        for (const scenario of SCENARIOS) {
            const city = settled();
            const run = new ScenarioRun({ scenario, world: city });

            expect(run.note, scenario.id).toBe(scenario.steps[0].note);
            expect(
                city.world.events.some((e) => e.text.includes(scenario.title)),
                scenario.id
            ).toBe(true);
        }
    });

    it('finds the worker running the most instances', () => {
        const city = new City({ seed: 1 });
        city.run(15_000);
        const worker = busiest(city);
        const mine = city.containersOn(worker)?.running.size ?? 0;
        const workers = MACHINES.filter((m) => WORKERS.includes(m.service)).map((m) => m.id);

        expect(mine).toBeGreaterThan(0);
        for (const id of workers) expect(city.containersOn(id)?.running.size ?? 0).toBeLessThanOrEqual(mine);
    });
});
