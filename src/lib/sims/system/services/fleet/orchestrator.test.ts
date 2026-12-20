import { describe, expect, it } from 'vitest';
import { Tally } from '#lib/core/data/tally';
import { Safety } from '#lib/sims/system/ops/safety';
import { MACHINES, type StateMachineId } from '#lib/sims/topology';
import { Orchestrator, ORCH, WORKERS } from './orchestrator';

const workers = MACHINES.filter((m) => WORKERS.includes(m.service)).map((m) => m.id);
const [W1, W2] = workers;
const make = () => {
    const safety = new Safety();
    return { safety, orch: new Orchestrator({ safety }) };
};
const hearAll = (orch: Orchestrator, now: number) => MACHINES.forEach((m) => orch.heard(m.id, now));

describe('Orchestrator.apply', () => {
    it('knows every machine as ready, and updates one when told', () => {
        const { orch } = make();
        expect(orch.nodes.size).toBe(MACHINES.length);
        orch.apply({ t: 'node', id: W1, ready: false });

        expect(orch.nodes.get(W1)!.ready).toBe(false);
        expect(orch.nodes.get(W2)!.ready).toBe(true);
    });

    it('cordons and drains a machine, and drains only while cordoned', () => {
        const { orch } = make();
        orch.apply({ t: 'cordon', id: W1, on: true, drain: true });
        expect(orch.nodes.get(W1)).toMatchObject({ cordoned: true, draining: true });
        orch.apply({ t: 'cordon', id: W1, on: false, drain: true });

        expect(orch.nodes.get(W1)).toMatchObject({ cordoned: false, draining: false });
    });

    it('makes a job once, gives it to a machine at the next epoch only, and finishes it for its holder only', () => {
        const { orch } = make();
        orch.apply({ t: 'job-new', name: 'compact/1' });
        orch.apply({ t: 'job-new', name: 'compact/1' });
        orch.apply({ t: 'job-assign', name: 'compact/1', node: W1, epoch: 2 });
        expect(orch.jobs.find('compact/1')!.epoch).toBe(0);
        orch.apply({ t: 'job-assign', name: 'compact/1', node: W1, epoch: 1 });
        orch.apply({ t: 'job-done', name: 'compact/1', node: W2, epoch: 1 });
        expect(orch.jobs.find('compact/1')!.done).toBe(false);
        expect(orch.fenced).toBe(1);
        orch.apply({ t: 'job-done', name: 'compact/1', node: W1, epoch: 1 });

        expect(orch.jobs.find('compact/1')!.done).toBe(true);
        expect(orch.completed).toBe(1);
    });

    it('refuses the finish of a holder whose turn has passed on', () => {
        const { orch, safety } = make();
        orch.apply({ t: 'job-new', name: 'compact/1' });
        orch.apply({ t: 'job-assign', name: 'compact/1', node: W1, epoch: 1 });
        orch.apply({ t: 'job-assign', name: 'compact/1', node: W2, epoch: 2 });
        orch.apply({ t: 'job-done', name: 'compact/1', node: W1, epoch: 1 });

        expect(orch.jobs.find('compact/1')!.done).toBe(false);
        expect(orch.fenced).toBe(1);
        expect(safety.broken.size).toBe(0);
    });

    it('keeps only the most recent jobs', () => {
        const { orch } = make();
        for (let i = 0; i < ORCH.keep + 5; i++) orch.apply({ t: 'job-new', name: `compact/${i}` });

        expect(orch.jobs.size).toBe(ORCH.keep);
        expect(orch.jobs.has('compact/0')).toBe(false);
    });
});

describe('Orchestrator.orders', () => {
    it('tells a machine whether it is cordoned and what jobs it holds, not those that are done', () => {
        const { orch } = make();
        orch.apply({ t: 'job-new', name: 'compact/1' });
        orch.apply({ t: 'job-assign', name: 'compact/1', node: W1, epoch: 1 });
        orch.apply({ t: 'cordon', id: W1, on: true });

        expect(orch.ordersFor(W1)).toMatchObject({ cordoned: true, jobs: [{ name: 'compact/1', epoch: 1 }] });
        expect(orch.ordersFor(W2).jobs).toEqual([]);
        orch.apply({ t: 'job-done', name: 'compact/1', node: W1, epoch: 1 });
        expect(orch.ordersFor(W1).jobs).toEqual([]);
    });

    it('says whether a completion is from the job’s holder now', () => {
        const { orch } = make();
        orch.apply({ t: 'job-new', name: 'j' });
        orch.apply({ t: 'job-assign', name: 'j', node: W1, epoch: 1 });

        expect(orch.current('j', W1, 1)).toBe(true);
        expect(orch.current('j', W2, 1)).toBe(false);
        expect(orch.current('j', W1, 2)).toBe(false);
        expect(orch.current('nope', W1, 1)).toBe(false);
    });
});

describe('Orchestrator.plan', () => {
    it('plans nothing until a new leader has had time to hear from everyone', () => {
        const { orch } = make();

        expect(orch.plan(ORCH.grace - 1, 0)).toEqual([]);
    });

    it('marks a machine not ready once it has been silent past the grace, and asks only once', () => {
        const { orch } = make();
        const now = ORCH.grace * 3;
        MACHINES.filter((m) => m.id !== W1).forEach((m) => orch.heard(m.id, now));
        const first = orch.plan(now, 0);
        const again = orch.plan(now + 1, 0);

        expect(first.map((p) => p.data)).toContainEqual({ t: 'node', id: W1, ready: false });
        expect(again).toEqual([]);
    });

    it('moves nothing when most of the fleet is silent at once, only says who is', () => {
        const { orch } = make();
        const now = ORCH.grace * 3;
        const out = orch.plan(now, 0, { random: () => 0.5, load: new Tally(), note: () => {} });

        expect(out.every((p) => p.data.t === 'node')).toBe(true);
    });

    it('starts a compaction job every so often once the first period has passed, and gives it to the least busy worker', () => {
        const { orch } = make();
        const now = ORCH.jobEvery * 2;
        hearAll(orch, now);
        const out = orch.plan(now, 0);

        expect(out.find((p) => p.data.t === 'job-new')?.data).toEqual({ t: 'job-new', name: 'compact/2' });
        orch.apply({ t: 'job-new', name: 'compact/2' });
        const next = orch.plan(now + ORCH.again + 1, 0).find((p) => p.data.t === 'job-assign')!.data as { node: StateMachineId };
        expect(workers).toContain(next.node);
    });

    it('gives a job to another worker when its holder is cordoned', () => {
        const { orch } = make();
        const now = ORCH.jobEvery * 2;
        hearAll(orch, now);
        orch.apply({ t: 'job-new', name: 'compact/2' });
        orch.apply({ t: 'job-assign', name: 'compact/2', node: W1, epoch: 1 });
        orch.apply({ t: 'cordon', id: W1, on: true });
        const assign = orch.plan(now, 0).find((p) => p.data.t === 'job-assign')!.data as { node: StateMachineId; epoch: number };

        expect(assign.node).not.toBe(W1);
        expect(assign.epoch).toBe(2);
    });
});

describe('Orchestrator.mayCordon', () => {
    it('lets a stateless machine be cordoned while another of its kind is left', () => {
        const { orch } = make();
        const gateway = MACHINES.find((m) => m.service === 'gateway')!.id;

        expect(orch.mayCordon(gateway)).toBeUndefined();
    });

    it('refuses what holds state, an unknown machine, and the last of its kind', () => {
        const { orch } = make();
        const ledger = MACHINES.find((m) => m.service === 'ledger')!.id;
        const gateways = MACHINES.filter((m) => m.service === 'gateway').map((m) => m.id);

        expect(orch.mayCordon(ledger)).toContain('only stateless machines');
        expect(orch.mayCordon('nowhere' as StateMachineId)).toContain('no machine called');
        for (const id of gateways.slice(1)) orch.apply({ t: 'cordon', id, on: true });
        expect(orch.mayCordon(gateways[0])).toContain('would be left serving');
    });
});
