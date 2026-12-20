<script lang="ts">
    import type { FramePerf, PerfReport } from '#lib/engine/perf/frame-perf';

    let { perf }: { perf: FramePerf } = $props();
    let report = $state<PerfReport | undefined>(undefined);

    // twice a second: a reading that jumps every frame cannot be read
    $effect(() => {
        const read = () => (report = perf.report());
        read();
        const timer = setInterval(read, 500);
        return () => clearInterval(timer);
    });

    const ms = (n: number) => n.toFixed(1).padStart(5, ' ');
</script>

<!-- Ctrl+Alt+P: where a frame's time goes (docs/features/rendering.md, "Frame cost") -->
{#if report}
    <div class="perf" role="status" aria-label="frame cost">
        <div>
            {report.fps.toFixed(0)} fps · {report.pixels[0]}×{report.pixels[1]} · {report.drawCalls} draws
        </div>
        <div>
            frame {ms(report.frame.mean)} · p95 {ms(report.frame.p95)} · worst {ms(report.frame.max)}
        </div>
        {#if report.supported}
            <div>
                gpu {ms(report.gpu.mean)} · p95 {ms(report.gpu.p95)} · worst {ms(report.gpu.max)}
            </div>
            {#each report.tasks as task (task.name)}
                <div class="row">gpu {task.name}<span>{ms(task.ms)}</span></div>
            {/each}
        {:else}
            <div>no GPU timers on this device (frame time only)</div>
        {/if}
        {#each report.sections as section (section.name)}
            <div class="row">cpu {section.name}<span>{ms(section.ms)}</span></div>
        {/each}
        <div class="knobs">
            {#each report.knobs as knob (knob.name)}
                <button type="button" onclick={() => perf.flip(knob.name)}>
                    {knob.name}: {knob.off ? 'OFF' : 'on'}
                </button>
            {/each}
        </div>
    </div>
{/if}

<style>
    .perf {
        position: absolute;
        top: 0.5rem;
        left: 0.5rem;
        z-index: 40;
        padding: 0.5rem 0.65rem;
        font: 0.72rem/1.35 var(--font-mono);
        white-space: pre;
        color: #d1fae5;
        background: rgba(5, 7, 10, 0.82);
        border: 1px solid #14532d;
        pointer-events: none;
    }
    .row {
        display: flex;
        justify-content: space-between;
        gap: 1.5rem;
    }
    .knobs {
        display: flex;
        gap: 0.4rem;
        margin-top: 0.35rem;
        pointer-events: auto;
    }
    button {
        font: inherit;
        color: inherit;
        background: transparent;
        border: 1px solid #14532d;
        padding: 0 0.4rem;
        cursor: pointer;
    }
</style>
