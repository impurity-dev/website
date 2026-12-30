<!-- Break a distributed system: the two live models, one at a time. -->
<script lang="ts">
    import type { Settings } from '#lib/core/runtime/settings';
    import { PipelineView, PlatformView } from '#lib/resume/viz/ui';
    import { LABS, type Lab } from '#lib/resume/rules/lab';

    let {
        settings,
        lab,
        active
    }: {
        /** What the visitor asked of the page. */
        settings: Settings;
        /** The live simulations, driven by their panels and by the terminal alike. */
        lab: Lab;
        /** Which of them is shown. */
        active: string;
    } = $props();
</script>

<section id="cluster" class="sim">
    <p class="cmd">./lab.sim --break-me</p>
    <h2>Break a distributed system</h2>
    <p class="lead">
        Two live models of the kind of system I build. Crash nodes, split the network, duplicate messages or ship something broken, then watch what happens to the data,
        consistency, throughput and recovery time, with the safety promises checked as you go.
    </p>
    <div class="labs" role="tablist" aria-label="choose a simulation">
        {#each LABS as one (one.id)}
            <button type="button" role="tab" aria-selected={active === one.id} onclick={() => lab.show(one.id)}>
                <b>./{one.title.replaceAll(' ', '-')}</b>
                <span>{one.about}</span>
            </button>
        {/each}
    </div>
    {#if active === 'pipeline'}
        <PipelineView {settings} session={lab.session} />
    {:else}
        <PlatformView {settings} session={lab.session} />
    {/if}
</section>
