/**
 * Everything the pipeline's panels show, read afresh from the city: one plain object, so the
 * parts of the view take what they draw from it and none of them reaches into the session.
 */
import { tableOf } from '#lib/core/table';
import { Vitals } from '#lib/sims/system';
import { LINKS, SERVICES } from '#lib/sims/topology';
import { blastRadius, describeMachine, flowOf, healthOf, latestJourney, slowestJourney, stagesOf } from './facts';
import type { LabSession } from './session';

/** How much history the charts keep (a third is drawn). */
export const HISTORY = 400;

/** What the panels are looking at: the machine selected, the service whose blast radius shows, the trace kept. */
export type Looking = {
    selected: string | undefined;
    entity: string;
    traced: 'latest' | 'slowest';
};

export const readPipeline = (session: LabSession, { selected, entity, traced }: Looking) => {
    const { city, scenario } = session;
    const flow = flowOf(city);
    const symptoms = session.symptoms;
    const history = city.history.slice(-HISTORY / 3);
    const journey = traced === 'latest' ? latestJourney(city) : slowestJourney(city);
    const stages = journey ? stagesOf(journey) : [];
    const open = session.incidents.at(-1);
    const graphs = city.of('graph').filter(city.world.isUp);
    const lag = graphs.length ? Math.max(...graphs.map(city.lag)) : 0;
    const mirrors = city.of('mirror').filter(city.world.isUp);
    const mirrorLag = mirrors.length ? Math.max(...mirrors.map(city.lag)) : 0;
    const net = city.world.network;
    const status = selected ? net.status.get(selected) : undefined;
    return {
        time: (city.now / 1000).toFixed(0),
        headline: symptoms.length ? symptoms.join(' · ') : 'healthy: all objectives met',
        healthy: !symptoms.length,
        down: flow.sli < 0.8,
        note: scenario?.note,
        playing: session.playing?.id,
        status: status && { ...status },
        facts: selected ? describeMachine(city, selected) : [],
        statuses: tableOf(
            SERVICES.map((s) => s.id),
            (id) => healthOf(city, id)
        ),
        reached: new Set(blastRadius(entity, LINKS)),
        journey: journey && { ...journey },
        stages,
        span: Math.max(1, ...stages.map((s) => s.to)),
        flow,
        lag,
        mirrorLag,
        dead: city.deadLetters,
        doubled: graphs.reduce((n, id) => n + (city.derived(id)?.doubled ?? 0), 0),
        // eslint-disable-next-line no-restricted-syntax -- a create/serve function or static create makes the instance it returns
        partitions: new Vitals({ city }).partitions(),
        incidents: session.incidents
            .slice(-4)
            .reverse()
            .map((i) => ({ ...i })),
        openFor: open && open.end === undefined ? city.now - open.start : undefined,
        history,
        events: city.world.events.slice(-60).reverse(),
        broken: new Map(city.env.safety.broken),
        checks: city.env.safety.checked,
        rate: city.workload.rate,
        loss: Math.round(net.loss * 100),
        duplication: Math.round(net.duplication * 100),
        delay: net.delay,
        wideDelay: net.wideDelay,
        poison: Math.round(city.workload.poison * 100),
        split: net.bridgeCut,
        safeguards: { ...city.env.safeguards },
        metrics: city.env.metrics,
        paused: session.paused,
        speed: session.speed
    };
};

export type PipelineState = ReturnType<typeof readPipeline>;
