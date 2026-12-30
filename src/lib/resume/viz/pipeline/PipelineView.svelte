<script lang="ts">
    import { getBrowser } from '#lib/core/runtime/browser-context';
    import type { Settings } from '#lib/core/runtime/settings';
    import '#lib/resume/viz/sim.css';
    import { SCENARIOS } from '#lib/sims/system';
    import { drawPipeline, PIPELINE_TRAFFIC } from '#lib/resume/viz/platform/platform-draw';
    import GraphView from '#lib/resume/viz/platform/GraphView.svelte';
    import { nodeAt, PIPELINE } from '#lib/resume/viz/platform/platform-layout';
    import { readPipeline } from './pipeline-state';
    import PipelineStage from './PipelineStage.svelte';
    import PipelineControls from './PipelineControls.svelte';
    import PipelineReadout from './PipelineReadout.svelte';
    import PipelineHow from './PipelineHow.svelte';
    import type { LabSession } from '#lib/resume/viz/platform/platform-session';

    let { session, settings }: { session: LabSession; settings: Settings } = $props();
    const browserService = getBrowser();

    /** Longest step in one frame, so a hidden tab does not fast-forward on return. */
    const MAX_FRAME = 100;

    let canvas = $state<HTMLCanvasElement>(null!);
    let selected = $state<string | undefined>(undefined);
    let entity = $state('ledger');
    let traced = $state<'latest' | 'slowest'>('slowest');
    let revision = $state(0);

    $effect(() => session.subscribe((r) => (revision = r)));

    /** Everything the panels show, read afresh from the city. */
    const view = $derived.by(() => {
        void revision;
        return readPipeline(session, { selected, entity, traced });
    });

    const act = (change: () => void) => {
        change();
        session.changed();
    };

    $effect(() => {
        const context = canvas?.getContext('2d');
        if (!context) return;
        let width = 0;
        let height = 0;
        let frame = 0;
        let last: number | undefined;
        let onScreen = true;
        // it starts still for anyone who asks for less motion; the play button is theirs
        if (settings.reducedMotion) session.paused = true;

        const tick = (now: number) => {
            const dt = last === undefined ? 0 : Math.min(MAX_FRAME, now - last);
            last = now;
            // time passes whether or not you are looking: the terminal may be driving it
            session.frame(dt);
            if (onScreen) drawPipeline(context, session, width, height, selected);
            frame = requestAnimationFrame(tick);
        };

        const sized = new ResizeObserver(() => {
            const ratio = Math.min(2, browserService.pixelRatio);
            width = canvas.clientWidth;
            height = canvas.clientHeight;
            canvas.width = width * ratio;
            canvas.height = height * ratio;
            context.setTransform(ratio, 0, 0, ratio, 0, 0);
        });
        sized.observe(canvas);
        const watched = new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting));
        watched.observe(canvas);
        frame = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(frame);
            sized.disconnect();
            watched.disconnect();
        };
    });

    const pick = (event: MouseEvent) => {
        const rect = canvas.getBoundingClientRect();
        selected = nodeAt(PIPELINE, event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
    };
</script>

<figure class="sim-panel pipeline">
    <div class="bar">
        <span class="title">pipeline.sim</span>
        <span class="headline" class:ok={view.healthy} class:bad={view.down} role="status">
            {view.headline}
        </span>
        <span class="transport">
            <button type="button" onclick={() => act(() => (session.paused = !session.paused))}>
                {view.paused ? '▶ play' : '❚❚ pause'}
            </button>
            <button type="button" disabled={!view.paused} onclick={() => act(() => session.advance(100))} title="advance 100 simulated milliseconds"> step </button>
            {#each [0.25, 1, 3] as speed (speed)}
                <button type="button" aria-pressed={view.speed === speed} onclick={() => act(() => (session.speed = speed))}>
                    {speed}×
                </button>
            {/each}
            <span class="clock">t={view.time}s</span>
        </span>
    </div>

    <div class="scenarios" role="group" aria-label="failure scenarios">
        <span>inject:</span>
        {#each SCENARIOS.filter((s) => s.lab === 'pipeline') as scenario (scenario.id)}
            <button type="button" title={scenario.summary} aria-pressed={view.playing === scenario.id} onclick={() => session.play(scenario.id)}>
                {scenario.title}
            </button>
        {/each}
        <button type="button" class="repair" onclick={session.repair}>repair all</button>
        <button type="button" onclick={session.reset}>reset</button>
    </div>
    <p class="note" role="status">
        {view.note ??
            'Clients write to a sharded ledger; each write goes by an outbox into a replicated log, and from there into the graph and search stores and across the bridge to the other region. Pick a failure, or click any machine to break it yourself.'}
    </p>

    <PipelineStage bind:canvas bind:selected {view} {session} {act} {pick} />
    <div class="legend" aria-label="legend">
        {#each PIPELINE_TRAFFIC as t (t.label)}
            <span><i style:--swatch={t.colour}></i>{t.label}</span>
        {/each}
        <span class="aside">messages are drawn slowed down, so you can follow them</span>
    </div>

    <PipelineControls {view} {session} {act} />

    <section class="graphs" aria-label="the city's services and what depends on what">
        <h4>
            what depends on what
            <span class:bad={view.lag > 40}>
                {view.lag ? `the graph store is ${view.lag} records behind the log` : 'the graph store has read the whole log'}
            </span>
        </h4>
        <GraphView statuses={view.statuses} reached={view.reached} selected={entity} onselect={(e) => (entity = e)} />
        <p>
            Fill shows health. Click any service for its blast radius (violet): if <b>{entity}</b>
            fails, {[...view.reached].join(', ') || 'nothing else'} would feel it.
        </p>
    </section>

    <PipelineReadout {view} bind:traced />

    <PipelineHow />
</figure>

<style>
    .graphs {
        border-top: 1px solid var(--line, #1d2b22);
        padding: 0.6rem 0.75rem;
    }
    .graphs h4 span.bad {
        color: #ff8fb1;
    }
    .graphs p {
        margin: 0.4rem 0 0;
    }
    .graphs p b {
        color: #e6efe9;
    }
</style>
