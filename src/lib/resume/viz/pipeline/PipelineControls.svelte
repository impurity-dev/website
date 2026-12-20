<!-- What can be turned: the network and the workload, and the safeguards and repairs. -->
<script lang="ts">
    import type { PipelineState } from './pipeline-state';
    import type { LabSession } from '#lib/resume/viz/platform/platform-session';

    let {
        view,
        session,
        act
    }: {
        view: PipelineState;
        session: LabSession;
        /** Make a change to the city, and tell the view. */
        act: (change: () => void) => void;
    } = $props();

    const dials = $derived([
        {
            label: 'requests/s (normal 20)',
            shown: `${view.rate}`,
            value: view.rate,
            max: 100,
            step: 5,
            set: (v: number) => (session.city.workload.rate = v)
        },
        {
            label: 'packet loss',
            shown: `${view.loss}%`,
            value: view.loss,
            max: 40,
            step: 1,
            set: (v: number) => (session.city.world.network.loss = v / 100)
        },
        {
            label: 'duplicates',
            shown: `${view.duplication}%`,
            value: view.duplication,
            max: 50,
            step: 1,
            set: (v: number) => (session.city.world.network.duplication = v / 100)
        },
        {
            label: 'added latency',
            shown: `${view.delay}ms`,
            value: view.delay,
            max: 800,
            step: 50,
            set: (v: number) => (session.city.world.network.delay = v)
        },
        {
            label: 'bridge latency',
            shown: `+${view.wideDelay}ms`,
            value: view.wideDelay,
            max: 1500,
            step: 100,
            set: (v: number) => (session.city.world.network.wideDelay = v)
        },
        {
            label: 'poison messages',
            shown: `${view.poison}%`,
            value: view.poison,
            max: 20,
            step: 1,
            set: (v: number) => {
                if (v) session.city.env.fixed = false;
                session.city.workload.poison = v / 100;
            }
        }
    ]);
</script>

<div class="controls">
    {#each dials as dial (dial.label)}
        <label>
            {dial.label} <b>{dial.shown}</b>
            <input type="range" min="0" max={dial.max} step={dial.step} value={dial.value} oninput={(e) => act(() => dial.set(+e.currentTarget.value))} />
        </label>
    {/each}
</div>
<div class="controls switches">
    <button type="button" aria-pressed={view.split} onclick={() => act(() => void session.city.splitRegions(!view.split))}> cut the bridge </button>
    {#each ['idempotency', 'ordering'] as const as guard (guard)}
        <button
            type="button"
            class:danger={!view.safeguards[guard]}
            aria-pressed={!view.safeguards[guard]}
            onclick={() => act(() => (session.city.env.safeguards[guard] = !view.safeguards[guard]))}
        >
            {guard}: {view.safeguards[guard] ? 'on' : 'OFF'}
        </button>
    {/each}
    <button type="button" disabled={!view.dead} onclick={() => act(() => void session.city.replay())}>
        fix + replay dead letters ({view.dead})
    </button>
    <button type="button" onclick={() => act(() => void session.city.rebuild())}> rebuild stores from log </button>
</div>

<style>
    .switches {
        border-top: 0;
        padding-top: 0;
    }
</style>
