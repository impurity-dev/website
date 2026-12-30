<!-- Core expertise. -->
<script lang="ts">
    import type { Resume } from '#lib/content/resume';

    let { resume }: { resume: Resume } = $props();
</script>

{#if resume.expertise.length}
    <section id="expertise" data-path="/home/tyler/about/expertise.txt">
        <p class="cmd">ls core-expertise/</p>
        <h2>Core expertise</h2>
        <ul class="expertise">
            {#each resume.expertise as area (area.name)}
                <li>{area.name}</li>
            {/each}
        </ul>
    </section>
{/if}
