import { describe, expect, it } from 'vitest';
import { MACHINES } from '#lib/sims/topology';
import { Live } from './live';

const settled = () => {
    const live = new Live({ seed: 1 });
    for (let i = 0; i < 300; i++) live.step(0.1);
    return live;
};

describe('Live', () => {
    it('builds nothing until the city is wanted', () => {
        const live = new Live({ seed: 1 });

        expect(live.started).toBe(false);
        live.step(0.1);
        expect(live.started).toBe(true);
    });

    it('never runs more than a tenth of a second in a frame', () => {
        const a = new Live({ seed: 2 });
        const b = new Live({ seed: 2 });
        a.step(100);
        b.step(0.1);

        expect(a.city.now).toBe(b.city.now);
    });

    it('says a machine is down when it is failed, and what it did', () => {
        const live = settled();
        const id = MACHINES[0].id;
        const fault = live.fail(id);

        expect(fault).toEqual({ ok: true, said: `${id} is down` });
        expect(live.isUp(id)).toBe(false);
        expect(live.health()[id].state).toBe('down');
    });

    it('fails a zone, the bridge or a whole service, and refuses what it does not know', () => {
        const live = settled();

        expect(live.fail('zone:a')).toMatchObject({ ok: true });
        expect(live.fail('bridge')).toMatchObject({ ok: true });
        expect(live.bridgeCut).toBe(true);
        expect(live.fail('ingress')).toMatchObject({ ok: true, said: 'every ingress is down' });
        expect(live.fail('nowhere')).toEqual({ ok: false, error: "fail: no machine, service or zone called 'nowhere'" });
        live.repair();
        expect(live.isUp(MACHINES[0].id)).toBe(true);
    });

    it('keeps the skew within 0 to 1', () => {
        const live = new Live({ seed: 1 });
        live.skew(5);
        expect(live.city.workload.skew).toBe(1);
        live.skew(-2);
        expect(live.city.workload.skew).toBe(0);
    });

    it('reports every machine in health, and some of them lead', () => {
        const live = settled();
        const health = live.health();

        expect(Object.keys(health)).toHaveLength(MACHINES.length);
        expect(Object.values(health).some((h) => h.leader)).toBe(true);
    });

    it('reports slots over every shard, and what is running in top', () => {
        const live = settled();

        expect(live.report('slots').filter((line) => line.startsWith('shard'))).toHaveLength(3);
        expect(live.top()[0]).toContain(`${MACHINES.length} machines`);
    });

    it('reads the log about a machine, or says nothing was logged', () => {
        const live = new Live({ seed: 1 });

        expect(live.logs('nothing-here')).toEqual(['nothing logged about nothing-here']);
    });

    it('follows a request to the end', () => {
        const live = settled();
        const { id } = live.trace();
        for (let i = 0; i < 50; i++) live.step(0.1);
        const traced = live.trace(id);

        expect(traced.done).toBe(true);
        expect(traced.lines.length).toBeGreaterThan(1);
        expect(live.trace('nope').lines).toEqual(['trace: no such request']);
    });
});
