<!-- What the city reports: the service level, correctness, incidents, a trace, the log and the events. -->
<script lang="ts">
    import type { EventKind } from '#lib/sims/system';
    import { INVARIANTS, type Invariant } from '#lib/sims/system';
    import { COLOURS } from '#lib/resume/viz/platform/platform-draw';
    import { sparkline } from '#lib/resume/viz/platform/chart';
    import { OBJECTIVE } from '#lib/resume/viz/platform/platform-facts';
    import { HISTORY, type PipelineState } from './pipeline-state';

    let {
        view,
        traced = $bindable()
    }: {
        view: PipelineState;
        /** Which journey is traced. */
        traced: 'latest' | 'slowest';
    } = $props();

    const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
    const millis = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${Math.round(ms)}ms`);

    const charts = $derived([
        {
            label: 'requests/s answered · failed',
            series: [
                {
                    values: view.history.map((h, i, all) => (i ? h.served - all[i - 1].served : 0)),
                    colour: COLOURS.green
                },
                {
                    values: view.history.map((h, i, all) => (i ? h.failed - all[i - 1].failed : 0)),
                    colour: COLOURS.red
                }
            ],
            floor: 30
        },
        {
            label: 'p99 request latency (line: 1s alert)',
            series: [
                { values: view.history.map(() => 1000), colour: '#4d6b5a' },
                { values: view.history.map((h) => h.p99), colour: COLOURS.amber }
            ],
            floor: 1500
        },
        {
            label: 'graph store behind the log, records',
            series: [{ values: view.history.map((h) => h.lag), colour: COLOURS.violet }],
            floor: 30
        },
        {
            label: 'other region behind, records',
            series: [{ values: view.history.map((h) => h.mirrorLag), colour: COLOURS.lime }],
            floor: 30
        }
    ]);

    const KIND: Partial<Record<EventKind, string>> = {
        fault: COLOURS.red,
        election: COLOURS.amber,
        failover: COLOURS.amber,
        recovery: COLOURS.green,
        data: COLOURS.cyan,
        request: COLOURS.dim,
        shed: COLOURS.amber,
        schedule: COLOURS.cyan,
        rollout: COLOURS.violet,
        violation: COLOURS.red
    };
</script>

<div class="readout">
    <section aria-label="service level">
        <h4>observability <span>last 10s</span></h4>
        <div class="slo">
            <div>
                <strong class:bad={view.flow.sli < OBJECTIVE.target}>
                    {(view.flow.sli * 100).toFixed(1)}%
                </strong>
                <span>visible within 1.5s · objective 99%</span>
            </div>
            <div>
                <strong class:bad={view.flow.burn > 1}>{view.flow.burn.toFixed(1)}×</strong>
                <span>error budget burn rate</span>
            </div>
        </div>
        <table>
            <thead>
                <tr><th>write to visible</th><th>p50</th><th>p95</th><th>p99</th></tr>
            </thead>
            <tbody>
                <tr>
                    <th>graph, east</th>
                    <td>{millis(view.flow.local.p50)}</td>
                    <td>{millis(view.flow.local.p95)}</td>
                    <td class:bad={view.flow.local.p99 > OBJECTIVE.ms}>
                        {millis(view.flow.local.p99)}
                    </td>
                </tr>
                <tr>
                    <th>copy, west</th>
                    <td>{millis(view.flow.remote.p50)}</td>
                    <td>{millis(view.flow.remote.p95)}</td>
                    <td>{millis(view.flow.remote.p99)}</td>
                </tr>
            </tbody>
        </table>
        <div class="numbers">
            <span>writes in <b>{view.flow.produced.toFixed(0)}/s</b></span>
            <span>applied <b>{view.flow.applied.toFixed(0)}/s</b></span>
            <span>in outboxes <b class:bad={view.flow.outbox > 40}>{view.flow.outbox}</b></span>
            <span>graph behind <b>{view.lag}</b></span>
            <span>other region behind <b>{view.mirrorLag}</b></span>
            <span>retries <b>{view.metrics.retries}</b></span>
            <span>writes refused as repeats <b>{view.metrics.dedupedWrites}</b></span>
            <span>log repeats dropped <b>{view.metrics.duplicatesAtLog}</b></span>
            <span>took effect twice <b class:bad={view.doubled}>{view.doubled}</b></span>
            <span>dead-lettered <b>{view.metrics.deadLettered}</b></span>
        </div>
        <div class="charts">
            {#each charts as chart (chart.label)}
                {@const top = Math.max(chart.floor, ...chart.series.flatMap((s) => s.values))}
                <div>
                    <span>{chart.label}</span>
                    <svg viewBox="0 0 100 29" preserveAspectRatio="none" aria-hidden="true">
                        {#each chart.series as series, i (i)}
                            <path d={sparkline(series.values, top, HISTORY / 3)} stroke={series.colour} />
                        {/each}
                    </svg>
                </div>
            {/each}
        </div>
    </section>

    <section class="safety" aria-label="safety properties">
        <h4>correctness, checked live <span>{view.checks} checks</span></h4>
        <ul>
            {#each Object.entries(INVARIANTS) as [key, text] (key)}
                {@const broken = view.broken.get(key as Invariant)}
                <li class:bad={broken}>
                    <b>{broken ? 'BROKEN' : 'holds'}</b>
                    {text}{broken ? `: ${broken}` : ''}
                </li>
            {/each}
        </ul>

        <h4 class="spaced">
            incidents
            <span>
                {view.openFor === undefined ? 'none open' : `open ${seconds(view.openFor)}`}
            </span>
        </h4>
        <ul>
            {#each view.incidents as incident (incident.start)}
                <li class:bad={incident.end === undefined}>
                    <b>
                        {incident.end === undefined ? 'OPEN' : seconds(incident.end - incident.start)}
                    </b>
                    at {seconds(incident.start)}: {incident.causes.join(', ')}
                </li>
            {:else}
                <li>None yet. Break something: time to recover is measured here.</li>
            {/each}
        </ul>

        <h4 class="spaced">
            trace
            <span>
                {#each ['slowest', 'latest'] as const as which (which)}
                    <button type="button" aria-pressed={traced === which} onclick={() => (traced = which)}>
                        {which}
                    </button>
                {/each}
            </span>
        </h4>
        {#if view.journey}
            <p class="traced">{view.journey.id} · {view.journey.key}</p>
            <ol class="waterfall">
                {#each view.stages as stage (stage.label)}
                    <li>
                        <span>{stage.label}</span>
                        <span class="track">
                            <i style:left="{(stage.from / view.span) * 100}%" style:width="{Math.max(0.8, ((stage.to - stage.from) / view.span) * 100)}%"></i>
                        </span>
                        <span>{millis(stage.to - stage.from)}</span>
                    </li>
                {/each}
            </ol>
        {:else}
            <p class="traced">Waiting for a write to reach both regions.</p>
        {/if}
    </section>

    <section class="log" aria-label="partitions">
        <h4>the event log's partitions</h4>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="scroll" role="region" tabindex="0" aria-label="partitions of the event log">
            <table>
                <thead>
                    <tr><th>partition</th><th>slowest store is behind by</th><th>state</th></tr>
                </thead>
                <tbody>
                    {#each view.partitions as p, i (i)}
                        <tr>
                            <th>{i}</th>
                            <td class:bad={p.stuck}>{p.depth}</td>
                            <td class:bad={p.stuck}>{p.stuck ? 'stuck' : 'flowing'}</td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
    </section>

    <section class="events" aria-label="event log">
        <h4>what happened, and why</h4>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <ol tabindex="0" aria-label="events, newest first">
            {#each view.events as event, i (`${event.at} ${event.text} ${i}`)}
                <li style:--kind={KIND[event.kind]}>
                    <time>{seconds(event.at)}</time>
                    {event.text}
                </li>
            {/each}
        </ol>
    </section>
</div>

<style>
    .slo {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.75rem;
        margin: 0.4rem 0;
    }
    .slo strong {
        display: block;
        color: #4af2a1;
        font-size: 1.5rem;
        line-height: 1.2;
    }
    .slo strong.bad {
        color: #ff5f6d;
    }
    .spaced {
        margin-top: 0.9rem;
    }
    h4 button {
        padding: 0 0.4rem;
        font-size: 0.68rem;
    }
    .traced {
        margin: 0.3rem 0;
        color: #e6efe9;
    }
    .waterfall li {
        display: grid;
        grid-template-columns: 11rem minmax(0, 1fr) 3.8rem;
        gap: 0.5rem;
        align-items: center;
    }
    .waterfall li span:last-child {
        color: #e6efe9;
        text-align: right;
    }
    .track {
        position: relative;
        height: 0.55rem;
        background: rgb(255 255 255 / 0.04);
    }
    .track i {
        position: absolute;
        top: 0;
        bottom: 0;
        background: #5ccfe6;
    }
    .log {
        grid-column: 1 / -1;
        border-top: 1px solid var(--line, #1d2b22);
    }
    .scroll {
        overflow-x: auto;
    }
    :global(.pipeline) .charts {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
</style>
