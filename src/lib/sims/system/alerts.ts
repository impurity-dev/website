/**
 * What would wake someone: the city's own opinion of whether it is healthy, from what it
 * measures. A healthy run raises none. They are real, so none is hidden.
 */
export type Sample = {
    at: number;
    served: number;
    failed: number;
    shed: number;
    limited: number;
    breakers: number;
    deadLetters: number;
    p99: number;
    errorRate: number;
    /** Records in the log that the graph has not yet applied. */
    lag: number;
    /** Records in the log that the other region has not yet received. */
    mirrorLag: number;
    /** Requests answered from an old copy. */
    stale: number;
};

export type Alert = { id: AlertId; text: string };
export type AlertId = 'errors' | 'slow' | 'shedding' | 'breaker' | 'dead-letters' | 'backlog' | 'mirror-behind' | 'stale';

export const SLO = { p99: 1000, errors: 0.02, backlog: 300, backlogSamples: 4 } as const;

/** The alerts firing at the last sample, given the one before and the run of samples. */
export const alertsFrom = (history: readonly Sample[]): Alert[] => {
    const now = history.at(-1);
    const before = history.at(-2);
    if (!now || !before) return [];
    const out: Alert[] = [];
    if (now.errorRate > SLO.errors)
        out.push({
            id: 'errors',
            text: `${Math.round(now.errorRate * 100)}% of requests are failing`
        });
    if (now.p99 > SLO.p99) out.push({ id: 'slow', text: `p99 latency is ${now.p99} ms` });
    if (now.shed > before.shed) out.push({ id: 'shedding', text: 'work is being turned away' });
    if (now.breakers > before.breakers) out.push({ id: 'breaker', text: 'a circuit breaker opened' });
    if (now.deadLetters > before.deadLetters) out.push({ id: 'dead-letters', text: 'a record was set aside as a dead letter' });
    if (now.stale > before.stale) out.push({ id: 'stale', text: 'answers are coming from old copies' });
    const run = history.slice(-SLO.backlogSamples);
    if (run.length === SLO.backlogSamples && run.every((s) => s.lag > SLO.backlog)) out.push({ id: 'backlog', text: `consumers are ${now.lag} records behind` });
    if (run.length === SLO.backlogSamples && run.every((s) => s.mirrorLag > SLO.backlog))
        out.push({
            id: 'mirror-behind',
            text: `the other region is ${now.mirrorLag} records behind`
        });
    return out;
};
