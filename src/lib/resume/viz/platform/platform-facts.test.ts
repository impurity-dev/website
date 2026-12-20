import { describe, expect, it } from 'vitest';
import { City } from '#lib/sims/system';
import { MACHINES } from '#lib/sims/topology';
import { blastRadius, describeMachine, flowOf, healthOf, isMachine, latestJourney, OBJECTIVE, runningOn, slowestJourney, stagesOf } from './platform-facts';

const settled = () => {
    const city = new City({ seed: 3 });
    city.run(25_000);
    return city;
};

describe('facts', () => {
    it('knows a machine by its id', () => {
        expect(isMachine(MACHINES[0].id)).toBe(true);
        expect(isMachine('gateway')).toBe(false);
    });

    it('turns a write’s milestones into hops after it was born, skipping what it has not reached', () => {
        const stages = stagesOf({ born: 100, acked: 130, logged: 180 });

        expect(stages.map((s) => [s.from, s.to])).toEqual([
            [0, 30],
            [30, 80]
        ]);
        expect(stagesOf({ born: 0 })).toEqual([]);
    });

    it('never lets a hop end before it began', () => {
        const [stage] = stagesOf({ born: 0, acked: 50 });

        expect(stage.to).toBeGreaterThanOrEqual(stage.from);
    });

    it('follows who depends on whom, through each step, without the service itself', () => {
        const links = [
            { from: 'web', to: 'api' },
            { from: 'api', to: 'db' },
            { from: 'cron', to: 'db' },
            { from: 'db', to: 'web' }
        ];

        expect(blastRadius('db', links)).toEqual(['api', 'cron', 'web']);
        expect(blastRadius('web', [])).toEqual([]);
    });

    it('says a service is healthy, degraded or down by its machines', () => {
        const city = settled();
        const own = MACHINES.filter((m) => m.service === 'gateway').map((m) => m.id);
        expect(healthOf(city, 'gateway')).toBe('healthy');
        city.world.kill(own[0]);
        expect(healthOf(city, 'gateway')).toBe('degraded');
        own.forEach(city.world.kill);

        expect(healthOf(city, 'gateway')).toBe('down');
    });

    it('describes a machine with its service and zone, and little more when it is down', () => {
        const city = settled();
        const id = MACHINES.find((m) => m.service === 'ledger')!.id;
        const facts = Object.fromEntries(describeMachine(city, id));

        expect(facts).toMatchObject({ zone: expect.any(String), state: 'up' });
        expect(facts).toHaveProperty('role');
        expect(facts).toHaveProperty('keys held');
        city.world.kill(id);
        expect(describeMachine(city, id).map(([k]) => k)).toEqual(['service', 'zone', 'state']);
        expect(describeMachine(city, 'nowhere')).toEqual([]);
    });

    it('lists what a worker is running, and nothing for a machine that runs none', () => {
        const city = settled();
        const worker = MACHINES.find((m) => city.containersOn(m.id)?.running.size)!.id;

        expect(runningOn(city, worker).length).toBeGreaterThan(0);
        expect(runningOn(city, MACHINES.find((m) => m.service === 'log')!.id)).toEqual([]);
    });

    it('judges the flow of writes against the objective, with a burn rate when it is missed', () => {
        const city = settled();
        const flow = flowOf(city);

        expect(flow.sli).toBeGreaterThan(OBJECTIVE.target - 0.05);
        expect(flow.produced).toBeGreaterThan(0);
        expect(flow.local.p50).toBeLessThanOrEqual(flow.local.p99);
        expect(flow.burn).toBeCloseTo((1 - flow.sli) / (1 - OBJECTIVE.target));
    });

    it('finds the newest and the slowest write that reached both regions', () => {
        const city = settled();
        const latest = latestJourney(city)!;
        const slowest = slowestJourney(city)!;
        const total = (j: NonNullable<typeof latest>) => Math.max(j.graph!, j.mirror!) - j.born;

        expect(latest.graph).toBeDefined();
        expect(latest.mirror).toBeDefined();
        expect(total(slowest)).toBeGreaterThanOrEqual(total(latest) - 1e-9);
    });
});
