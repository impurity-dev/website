import { describe, expect, it } from 'vitest';
import { City } from '#lib/sims/system/city';
import { Telemetry } from './telemetry';
import type { Message } from '#lib/sims/system/messages';

const req = (id: string, trace?: string): Message => ({
    type: 'req',
    id,
    op: { kind: 'read', key: 'count:hot' },
    priority: 'normal',
    deadline: 1e9,
    client: 'c',
    trace
});

describe('what the machines’ talk shows', () => {
    it('counts the work between wards, both ways, and not the upkeep', () => {
        const t = new Telemetry();
        for (let i = 0; i < 10; i++) t.note(1000 + i * 100, 'ingress-a', 'gateway-a', req(`r${i}`));
        t.note(1500, 'gateway-a', 'ingress-a', { type: 'res', id: 'r0', ok: true });
        // heartbeats and consensus are not the city's work
        t.note(1500, 'graph-a', 'control-a', { type: 'beat', node: 'graph-a' });
        expect(t.rate('edge', 'service-row', 2000)).toBeCloseTo(5.5, 1);
        expect(t.rate('service-row', 'edge', 2000)).toBe(t.rate('edge', 'service-row', 2000));
        expect(t.rate('edge', 'canals', 2000)).toBe(0);
        expect(t.load('gateway-a', 2000)).toBeCloseTo(5, 1);
        expect(t.load('control-a', 2000)).toBe(0);
        // and old news goes
        expect(t.rate('edge', 'service-row', 9000)).toBe(0);
    });

    it('counts refusals apart, and traffic inside a ward as no traffic between wards', () => {
        const t = new Telemetry();
        t.note(100, 'gateway-a', 'ingress-a', { type: 'res', id: 'x', ok: false, error: 'shed' });
        t.note(100, 'gateway-a', 'platform-a', req('y'));
        expect(t.failures('edge', 'service-row', 1000)).toBeCloseTo(0.5);
        expect(t.rate('service-row', 'service-row', 1000)).toBe(0);
    });

    it('follows only what it was asked to, hop by hop, and the answers back', () => {
        const t = new Telemetry();
        t.begin('t1', 0);
        t.note(10, 'ingress-a', 'gateway-a', req('a1', 't1'));
        t.note(20, 'gateway-a', 'platform-a', req('a2', 't1'));
        t.note(30, 'gateway-a', 'platform-a', req('other'));
        t.note(40, 'platform-a', 'gateway-a', { type: 'res', id: 'a2', ok: true });
        const hops = t.traces.find('t1')!.hops;
        expect(hops.map((h) => `${h.what}:${h.from}>${h.to}`)).toEqual(['req:ingress-a>gateway-a', 'req:gateway-a>platform-a', 'res:platform-a>gateway-a']);
        expect(t.traces.has('other')).toBe(false);
    });
});

describe('the city, watched', () => {
    it('shows traffic between the wards a request passes through, and none where it does not go', () => {
        const city = new City({ seed: 3 });
        city.run(20_000);
        const now = city.now;
        expect(city.telemetry.rate('edge', 'service-row', now)).toBeGreaterThan(2);
        expect(city.telemetry.rate('service-row', 'cache-market', now)).toBeGreaterThan(1);
        expect(city.telemetry.rate('harbour', 'tower', now)).toBe(0);
        // busy machines are the ones in the way
        expect(city.telemetry.load('gateway-a', now) + city.telemetry.load('gateway-b', now)).toBeGreaterThan(1);
    });

    it('follows a request from the edge, through the services to the data and back', () => {
        const city = new City({ seed: 3 });
        city.run(8_000);
        const id = city.trace('count:cold')!;
        city.run(3_000);
        const trace = city.telemetry.traces.find(id)!;
        expect(trace.done).toMatchObject({ ok: true });
        const wards = trace.hops.map((h) => h.to.replace(/-.*/, ''));
        for (const service of ['gateway', 'platform', 'cache', 'ledger']) expect(wards).toContain(service);
        // it goes in at the edge and comes back to it
        expect(trace.hops[0].from).toMatch(/^ingress/);
        expect(trace.hops.at(-1)).toMatchObject({ what: 'res', ok: true });
        expect(trace.hops.at(-1)!.to).toMatch(/^ingress/);
    });

    it('knows when each machine was last heard, and that a dead one has gone quiet', () => {
        const city = new City({ seed: 3 });
        city.run(10_000);
        expect(city.sinceBeat('graph-a')).toBeLessThan(1.2);
        city.world.kill('graph-a');
        city.run(4_000);
        expect(city.sinceBeat('graph-a')).toBeGreaterThan(3);
        expect(city.sinceBeat('graph-b')).toBeLessThan(1.2);
    });

    it('shows the job a machine is running and how far along it is', () => {
        const city = new City({ seed: 6 });
        let found: { machine: string; progress: number } | undefined;
        for (let t = 0; t < 40_000 && !found; t += 100) {
            city.run(100);
            for (const m of city.world.machines) {
                const job = city.jobOn(m);
                if (job) found = { machine: m, progress: job.progress };
            }
        }
        expect(found).toBeDefined();
        expect(found!.machine).toMatch(/^(consumers|batch)-/);
        city.run(1500);
        expect(city.jobOn(found!.machine)?.progress ?? 1).toBeGreaterThan(found!.progress);
        city.run(4000);
        expect(city.jobOn(found!.machine)).toBeUndefined();
    });
});
