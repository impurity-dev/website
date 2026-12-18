<!-- Selected projects. -->
<script lang="ts">
    import { slug } from '#lib/content/fs';
    import type { Resume } from '#lib/content/resume';

    let { resume }: { resume: Resume } = $props();
</script>

{#if resume.projects.length}
    <section id="projects" data-path="/home/tyler/projects">
        <p class="cmd">ls -l projects/</p>
        <h2>Selected projects</h2>
        <ul class="projects">
            {#each resume.projects as project (project.name)}
                <li data-path="/home/tyler/projects/{slug(project.name)}">
                    <p class="path">{slug(project.name)}/</p>
                    <h3>{project.name}</h3>
                    <p>{project.description}</p>
                    <p class="stack">
                        {#each project.tech as tech (tech)}<span>[{tech}]</span>
                        {/each}
                    </p>
                    {#if project.org}<em># {project.org}</em>{/if}
                </li>
            {/each}
        </ul>
    </section>
{/if}
