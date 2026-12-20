<!-- Technical skills. -->
<script lang="ts">
    import { slug } from '#lib/content/fs';
    import type { Resume } from '#lib/content/resume';

    let { resume }: { resume: Resume } = $props();
</script>

{#if resume.skills.length}
    <section id="skills" data-path="/home/tyler/skills">
        <p class="cmd">cat skills.yaml</p>
        <h2>Technical skills</h2>
        <dl class="skills">
            {#each resume.skills as group (group.category)}
                <div data-path="/home/tyler/skills/{slug(group.label)}.txt">
                    <dt>{group.category}:</dt>
                    <dd>
                        <ul>
                            {#each group.items as item (item)}
                                <li>{item}</li>
                            {/each}
                        </ul>
                    </dd>
                </div>
            {/each}
        </dl>
    </section>
{/if}
