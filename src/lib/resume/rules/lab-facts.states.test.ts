import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Lab } from './lab';

const flow = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('#lib/resume/viz', async (original) => ({ ...(await original<object>()), flowOf: () => flow.value }));
const { labFacts } = await import('./lab-facts');
const { OBJECTIVE } = await import('#lib/resume/viz');

const city = (over: Record<string, unknown> = {}) => ({
    now: 5000,
    of: () => ['g1', 'g2'],
    lag: (id: string) => (id === 'g1' ? 3 : 7),
    world: { isUp: () => true, network: { bridgeCut: false } },
    fleet: undefined,
    controlLeader: () => ({ self: 'control-a' }),
    serving: { recent: { success: 1 } },
    ...over
});
const pipeline = (cityOver: Record<string, unknown> = {}, session: Record<string, unknown> = {}) =>
    ({ active: 'pipeline', session: { city: city(cityOver), paused: false, symptoms: [], ...session } }) as unknown as Lab;
const platform = (cityOver: Record<string, unknown> = {}, session: Record<string, unknown> = {}) =>
    ({ active: 'platform', session: { city: city(cityOver), paused: false, symptoms: [], ...session } }) as unknown as Lab;
const by = (facts: ReturnType<typeof labFacts>, label: string) => facts.find((f) => f.label === label)!;

beforeEach(() => {
    flow.value = { sli: 1, local: { p99: 100 } };
});

describe('labFacts, the pipeline in each state', () => {
    it('reads the worst lag of the stores that are up, and none when none is', () => {
        expect(by(labFacts(pipeline()), 'lag').value).toBe('7');
        expect(by(labFacts(pipeline({ world: { isUp: () => false, network: { bridgeCut: false } } })), 'lag').value).toBe('0');
    });

    it('is paused, or degraded with its alerts, or healthy', () => {
        expect(by(labFacts(pipeline({}, { paused: true })), 'pipeline').value).toBe('paused');
        expect(by(labFacts(pipeline({}, { symptoms: ['slow'] })), 'pipeline')).toMatchObject({ value: 'degraded', tone: 'warn' });
        expect(by(labFacts(pipeline()), 'pipeline')).toMatchObject({ value: 'healthy', tone: 'good' });
    });

    it('grades the objective: met, close, missed', () => {
        flow.value = { sli: OBJECTIVE.target, local: { p99: 1 } };
        expect(by(labFacts(pipeline()), 'slo').tone).toBe('good');
        flow.value = { sli: 0.93, local: { p99: 1 } };
        expect(by(labFacts(pipeline()), 'slo').tone).toBe('warn');
        flow.value = { sli: 0.5, local: { p99: 1 } };

        expect(by(labFacts(pipeline()), 'slo').tone).toBe('bad');
    });

    it('warns of latency over what is wanted, and of regions that are split', () => {
        flow.value = { sli: 1, local: { p99: OBJECTIVE.ms + 1 } };
        expect(by(labFacts(pipeline()), 'p99').tone).toBe('warn');
        const split = labFacts(pipeline({ world: { isUp: () => true, network: { bridgeCut: true } } }));

        expect(by(split, 'regions')).toMatchObject({ value: 'split', tone: 'bad' });
    });
});

describe('labFacts, the platform in each state', () => {
    const fleet = (over: Record<string, unknown> = {}) => ({ readyCount: 3, apps: new Map([['web', { replicas: 3 }]]), converged: true, ...over });

    it('is healthy when converged, healing when not, paused, or without a quorum', () => {
        expect(by(labFacts(platform({ fleet: fleet() })), 'cluster')).toMatchObject({ value: 'healthy', tone: 'good' });
        expect(by(labFacts(platform({ fleet: fleet({ converged: false }) })), 'cluster')).toMatchObject({ value: 'healing', tone: 'warn' });
        expect(by(labFacts(platform({ fleet: fleet() }, { paused: true })), 'cluster').value).toBe('paused');
        expect(by(labFacts(platform({ fleet: fleet(), controlLeader: () => undefined })), 'cluster')).toMatchObject({ value: 'no quorum', tone: 'bad' });
    });

    it('counts what is ready of what is wanted, and warns when short; no fleet is nothing of nothing', () => {
        expect(by(labFacts(platform({ fleet: fleet() })), 'ready')).toMatchObject({ value: '3/3', tone: 'good' });
        expect(by(labFacts(platform({ fleet: fleet({ readyCount: 1 }) })), 'ready')).toMatchObject({ value: '1/3', tone: 'warn' });
        expect(by(labFacts(platform()), 'ready')).toMatchObject({ value: '0/0', tone: 'good' });
    });

    it('grades the traffic and names the leader, or none', () => {
        expect(by(labFacts(platform({ serving: { recent: { success: 0.99 } } })), 'traffic ok').tone).toBe('good');
        expect(by(labFacts(platform({ serving: { recent: { success: 0.9 } } })), 'traffic ok').tone).toBe('warn');
        expect(by(labFacts(platform({ serving: { recent: { success: 0.2 } } })), 'traffic ok').tone).toBe('bad');
        expect(by(labFacts(platform()), 'control leader')).toMatchObject({ value: 'control-a', tone: undefined });
        expect(by(labFacts(platform({ controlLeader: () => undefined })), 'control leader')).toMatchObject({ value: 'none', tone: 'bad' });
    });
});
