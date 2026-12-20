/** The vital signs of the view in front, most important first. */
import type { Lab } from './lab';
import { flowOf, OBJECTIVE } from '#lib/resume/viz';

export type Fact = { label: string; value: string; tone?: 'good' | 'warn' | 'bad' };

const share = (value: number, good: number, fair: number): Fact['tone'] => (value >= good ? 'good' : value >= fair ? 'warn' : 'bad');

export const labFacts = (lab: Lab): Fact[] => {
    const { session } = lab;
    const { city, paused } = session;
    if (lab.active === 'pipeline') {
        const flow = flowOf(city);
        const symptoms = session.symptoms;
        const graphs = city.of('graph').filter(city.world.isUp);
        const lag = graphs.length ? Math.max(...graphs.map(city.lag)) : 0;
        const split = city.world.network.bridgeCut;
        return [
            {
                label: 'pipeline',
                value: paused ? 'paused' : symptoms.length ? 'degraded' : 'healthy',
                tone: symptoms.length ? 'warn' : 'good'
            },
            {
                label: 'slo',
                value: `${(flow.sli * 100).toFixed(1)}%`,
                tone: share(flow.sli, OBJECTIVE.target, 0.9)
            },
            {
                label: 'p99',
                value: `${flow.local.p99}ms`,
                tone: flow.local.p99 > OBJECTIVE.ms ? 'warn' : undefined
            },
            { label: 'lag', value: `${lag}` },
            {
                label: 'regions',
                value: split ? 'split' : 'linked',
                tone: split ? 'bad' : undefined
            },
            { label: 't', value: `${Math.floor(city.now / 1000)}s` }
        ];
    }
    const fleet = city.fleet;
    const leader = city.controlLeader();
    const ready = fleet?.readyCount ?? 0;
    const wanted = [...(fleet?.apps.values() ?? [])].reduce((n, a) => n + a.replicas, 0);
    const { success } = city.serving.recent;
    return [
        {
            label: 'cluster',
            value: paused ? 'paused' : !leader ? 'no quorum' : fleet?.converged ? 'healthy' : 'healing',
            tone: !leader ? 'bad' : fleet?.converged ? 'good' : 'warn'
        },
        {
            label: 'ready',
            value: `${ready}/${wanted}`,
            tone: ready >= wanted ? 'good' : 'warn'
        },
        {
            label: 'traffic ok',
            value: `${(success * 100).toFixed(0)}%`,
            tone: share(success, 0.98, 0.8)
        },
        {
            label: 'control leader',
            value: leader?.self ?? 'none',
            tone: leader ? undefined : 'bad'
        },
        { label: 't', value: `${Math.floor(city.now / 1000)}s` }
    ];
};
