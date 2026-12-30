import { describe, expect, it, vi } from 'vitest';
import { LabSession, ScenarioRuns } from './platform-session';
import { SCENARIOS } from '#lib/sims/system';
import { integration } from '#lib/_test/integration';

describe('LabSession', () => {
    it('is already serving everything when first seen', () => {
        const { city } = new LabSession({ seed: 7 });
        expect(city.fleet!.converged).toBe(true);
        expect(city.serving.recent.success).toBeGreaterThan(0.5);
        expect(city.history).toHaveLength(0);
        expect(city.env.journeys.recent.some((j) => j.mirror !== undefined)).toBe(true);
    });

    it('runs at the chosen speed, holds when paused, and tells followers', () => {
        const session = new LabSession({ seed: 7 });
        const seen = vi.fn();
        session.subscribe(seen);
        const start = session.city.now;
        session.speed = 2;
        for (let i = 0; i < 10; i++) session.frame(50);
        expect(session.city.now - start).toBe(1000);
        expect(seen.mock.calls.length).toBeGreaterThan(3);
        session.paused = true;
        session.frame(500);
        expect(session.city.now - start).toBe(1000);
    });

    it('times an incident from the first alert to recovery, adding causes as they come, and ends it once quiet', () => {
        const session = new LabSession({ seed: 7 });
        let raised: { id: string; text: string }[] = [];
        Object.defineProperty(session.city, 'alerts', { get: () => raised, set: () => {}, configurable: true });
        session.advance(100);
        expect(session.incidents).toHaveLength(0);
        raised = [{ id: 'errors', text: 'requests failing' }];
        session.advance(100);
        expect(session.incidents).toEqual([{ start: session.city.now, causes: ['requests failing'] }]);
        raised = [
            { id: 'errors', text: 'requests failing' },
            { id: 'slow', text: 'p99 is high' }
        ];
        session.advance(100);
        expect(session.incidents).toHaveLength(1);
        expect(session.incidents[0].causes).toEqual(['requests failing', 'p99 is high']);
        raised = [];
        session.advance(100);
        const quietFrom = session.city.now;
        session.advance(2000);
        expect(session.incidents[0].end).toBeUndefined();
        session.advance(2000);
        expect(session.incidents[0].end).toBeLessThanOrEqual(quietFrom);
        expect(session.incidents[0].end).toBeGreaterThan(session.incidents[0].start);
        raised = [{ id: 'errors', text: 'again' }];
        session.advance(100);
        expect(session.incidents).toHaveLength(2);
    });

    it('keeps only the last twenty incidents', () => {
        const session = new LabSession({ seed: 7 });
        let raised: { id: string; text: string }[] = [];
        Object.defineProperty(session.city, 'alerts', { get: () => raised, set: () => {}, configurable: true });
        for (let i = 0; i < 22; i++) {
            raised = [{ id: 'errors', text: `fault ${i}` }];
            session.advance(100);
            raised = [];
            session.advance(100);
            session.advance(3200);
        }
        expect(session.incidents).toHaveLength(20);
        expect(session.incidents.at(-1)!.causes).toEqual(['fault 21']);
    });

    it('says nothing to return to, and nothing to commit, when the control plane cannot', () => {
        const session = new LabSession({ seed: 7 });
        expect(session.rollback('web')).toBeUndefined();
        session.city.world.kill('control-a');
        session.city.world.kill('control-b');
        session.advance(5000);
        expect(session.scale('web', 5)).toBe(false);
        expect(session.release('web')).toBeUndefined();
    });

    integration('only releases forward, and rolls back to what ran before', () => {
        const session = new LabSession({ seed: 7 });
        expect(session.release('web')).toBe('v2');
        session.advance(40_000);
        expect(session.rollback('web')).toBe('v1');
        session.advance(40_000);
        // forward again, never reusing a number that has been out
        expect(session.release('web')).toBe('v3');
    });

    integration('repairs a bad release, a drained machine and a cut bridge along with everything else', () => {
        const session = new LabSession({ seed: 7 });
        const { city } = session;
        session.release('web', true);
        city.drain('batch-a');
        city.world.kill('control-a');
        city.splitRegions(true);
        session.advance(15_000);
        session.repair();
        session.advance(90_000);
        expect(city.fleet!.converged).toBe(true);
        expect(city.controlView()!.orchestrator.nodes.get('batch-a')!.cordoned).toBe(false);
        expect(city.world.network.bridgeCut).toBe(false);
        expect(city.env.broken.size).toBe(1);
        expect(city.fleet!.apps.find('web')!.version).toBe('v1');
    });

    it('starts each scenario from a healthy city', () => {
        const session = new LabSession({ seed: 7 });
        session.city.world.kill('consumers-a');
        expect(session.play('flaky-network')).toBe(true);
        expect(session.city.world.isUp('consumers-a')).toBe(true);
        expect(session.play('nonsense')).toBe(false);
    });

    integration('puts right the damage done with a safeguard off, by rebuilding from the log', () => {
        const session = new LabSession({ seed: 7 });
        session.play('no-safeguards');
        session.advance(40_000);
        expect(session.scenario!.done).toBe(true);
        session.advance(60_000);
        expect([...session.city.env.safety.broken]).toEqual([]);
        expect(session.city.env.safeguards).toEqual({ idempotency: true, ordering: true });
    });

    integration('times an incident from the first alert to recovery', () => {
        const session = new LabSession({ seed: 7 });
        session.play('poison');
        const step = (ms: number) => {
            for (let t = 0; t < ms; t += 1000) session.advance(1000);
        };
        // records the consumers cannot read are set aside, and an alert says so
        step(30_000);
        expect(session.incidents.length).toBeGreaterThan(0);
        session.repair();
        step(120_000);
        expect(session.incidents.every((i) => i.end !== undefined)).toBe(true);
        expect(session.incidents[0].causes.join()).toContain('dead letter');
    });

    it('keeps only the messages still being drawn', () => {
        const session = new LabSession({ seed: 7 });
        session.advance(2000);
        const now = session.city.now;
        expect(session.flights.length).toBeGreaterThan(0);
        expect(session.flights.length).toBeLessThanOrEqual(500);
        expect(session.flights.every((f) => f.arrives + 520 >= now - 520)).toBe(true);
    });
});

describe('LabSession runs', () => {
    it('start a scenario through the runs it is given', () => {
        const start = vi.fn(() => ({}) as never);
        const session = new LabSession({ seed: 7, runs: Object.assign(new ScenarioRuns(), { start }) });

        expect(session.play(SCENARIOS[0].id)).toBe(true);
        expect(start).toHaveBeenCalledOnce();
    });
});
