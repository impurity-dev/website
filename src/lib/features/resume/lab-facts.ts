/** The vital signs of the simulation in front, most important first. */
import type { Lab } from './lab';
import { REGIONS } from '$lib/features/simulations/pipeline/model';
import { TUNING } from '$lib/features/simulations/pipeline/system';

export type Fact = { label: string; value: string; tone?: 'good' | 'warn' | 'bad' };

const share = (value: number, good: number, fair: number): Fact['tone'] =>
	value >= good ? 'good' : value >= fair ? 'warn' : 'bad';

export const labFacts = (lab: Lab): Fact[] => {
	if (lab.active === 'pipeline') {
		const { pipeline, paused } = lab.pipeline;
		const { sli, local } = pipeline.metrics;
		const symptoms = pipeline.symptoms();
		return [
			{
				label: 'pipeline',
				value: paused
					? 'paused'
					: pipeline.offline
						? 'partly offline'
						: symptoms.length
							? 'degraded'
							: 'healthy',
				tone: pipeline.offline ? 'bad' : symptoms.length ? 'warn' : 'good'
			},
			{
				label: 'slo',
				value: `${(sli * 100).toFixed(1)}%`,
				tone: share(sli, TUNING.sloTarget, 0.9)
			},
			{
				label: 'p99',
				value: `${local.p99}ms`,
				tone: local.p99 > TUNING.slo ? 'warn' : undefined
			},
			{ label: 'lag', value: `${REGIONS.reduce((n, r) => n + pipeline.lag(r), 0)}` },
			{
				label: 'regions',
				value: pipeline.partitioned ? 'split' : 'linked',
				tone: pipeline.partitioned ? 'bad' : undefined
			},
			{ label: 't', value: `${Math.floor(pipeline.now / 1000)}s` }
		];
	}
	const { cluster, paused } = lab.platform;
	const { running, desired, success } = cluster.metrics;
	const leader = cluster.leader;
	return [
		{
			label: 'cluster',
			value: paused ? 'paused' : !leader ? 'no quorum' : cluster.converged ? 'healthy' : 'healing',
			tone: !leader ? 'bad' : cluster.converged ? 'good' : 'warn'
		},
		{ label: 'ready', value: `${running}/${desired}`, tone: running >= desired ? 'good' : 'warn' },
		{
			label: 'traffic ok',
			value: `${(success * 100).toFixed(0)}%`,
			tone: share(success, 0.98, 0.8)
		},
		{ label: 'store leader', value: leader?.id ?? 'none', tone: leader ? undefined : 'bad' },
		{ label: 't', value: `${Math.floor(cluster.now / 1000)}s` }
	];
};
