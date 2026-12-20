<!-- Experience, as a commit history. -->
<script lang="ts">
    import type { Resume } from '#lib/content/resume';

    let { resume, vaults }: { resume: Resume; vaults: readonly string[] } = $props();
</script>

{#if resume.experience.length}
    <section id="experience" data-path="/home/tyler/experience">
        <p class="cmd">git log --career</p>
        <h2>Experience</h2>
        <ol class="history">
            {#each resume.experience as job, i (`${job.company} ${job.period}`)}
                <li data-path="/home/tyler/experience/{vaults[i]}">
                    <div class="head">
                        <h3>{job.role} <span>@ {job.company}</span></h3>
                        <p class="when">
                            {#if i === 0}<b>HEAD</b>{/if}
                            {job.period}
                        </p>
                    </div>
                    {#if job.summary}<p class="context">{job.summary}</p>{/if}
                    <ul class="added">
                        {#each job.highlights as highlight (highlight)}
                            <li class="key">{highlight}</li>
                        {/each}
                        {#each job.more ?? [] as item (item)}
                            <li>{item}</li>
                        {/each}
                    </ul>
                </li>
            {/each}
        </ol>
    </section>
{/if}
