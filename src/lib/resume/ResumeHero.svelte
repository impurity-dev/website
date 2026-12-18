<!-- The name and what is said of it, and the figures that stand behind it. -->
<script lang="ts">
    import { external } from '#lib/kit/link';
    import type { Resume } from '#lib/content/resume';

    let { resume, primary }: { resume: Resume; primary: Resume['contact'][number] | undefined } = $props();
    const profile = $derived(resume.profile);
</script>

<header>
    <div class="who" data-path="/home/tyler/about/profile.txt">
        <p class="cmd">whoami</p>
        <h1>{profile.name}<span class="cursor" aria-hidden="true"></span></h1>
        <p class="role">{profile.headline}</p>
        <p class="focus">{profile.focus}</p>
        <p class="cmd">cat summary.txt</p>
        <p class="summary">{profile.summary}</p>
        <div class="calls">
            <a class="solid" href="#distributed">./view-the-work</a>
            {#if primary}
                <a {...external(primary.href)}>
                    open {primary.label.toLowerCase()} ↗
                </a>
            {/if}
        </div>
    </div>
</header>

{#if resume.metrics.length}
    <ul class="metrics" aria-label="highlights">
        {#each resume.metrics as metric (metric.label)}
            <li>
                <strong>{metric.value}</strong>
                <span>{metric.label}</span>
                {#if metric.org}<em># {metric.org}</em>{/if}
            </li>
        {/each}
    </ul>
{/if}
