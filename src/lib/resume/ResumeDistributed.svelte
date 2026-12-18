<!-- Distributed systems, in production. -->
<script lang="ts">
    import type { Resume } from '#lib/content/resume';

    let { resume }: { resume: Resume } = $props();
</script>

{#if resume.distributed.length}
    <section id="distributed" data-path="/home/tyler/about/distributed-systems.md">
        <p class="cmd">cat distributed-systems/*.md</p>
        <h2>Distributed systems, in production</h2>
        <ul class="evidence">
            {#each resume.distributed as work (work.title)}
                <li>
                    <h3>{work.title}</h3>
                    <p>{work.detail}</p>
                    {#if work.org}<em># {work.org}</em>{/if}
                </li>
            {/each}
        </ul>
    </section>
{/if}
