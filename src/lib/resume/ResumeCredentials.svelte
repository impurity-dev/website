<!-- Education, certifications, publications and awards. -->
<script lang="ts">
    import type { Resume } from '#lib/content/resume';

    let { resume }: { resume: Resume } = $props();
    const credentials = $derived(resume.education.length + resume.certifications.length + resume.publications.length + resume.awards.length);
    const joined = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ');
</script>

{#if credentials}
    <section id="credentials" data-path="/home/tyler/about">
        <p class="cmd">verify --credentials</p>
        <h2>Credentials</h2>
        <div class="credentials">
            {#if resume.education.length}
                <div data-path="/home/tyler/about/education.txt">
                    <h3>Education</h3>
                    <ul>
                        {#each resume.education as entry (`${entry.degree} ${entry.school}`)}
                            <li>
                                <b>{entry.degree}</b>
                                <span>
                                    {joined(entry.focus, entry.school, entry.period)}
                                </span>
                            </li>
                        {/each}
                    </ul>
                </div>
            {/if}
            {#if resume.certifications.length}
                <div data-path="/home/tyler/about/certifications.txt">
                    <h3>Certifications</h3>
                    <ul>
                        {#each resume.certifications as entry (entry.name)}
                            <li>
                                <b>{entry.name}</b><span>
                                    {joined(entry.issuer, entry.year)}
                                </span>
                            </li>
                        {/each}
                    </ul>
                </div>
            {/if}
            {#if resume.publications.length}
                <div data-path="/home/tyler/about/publications.txt">
                    <h3>Publications</h3>
                    <ul>
                        {#each resume.publications as entry (entry.title)}
                            <li>
                                <b>{entry.title}</b>
                                <span>{joined(entry.venue, entry.year, entry.note)}</span>
                            </li>
                        {/each}
                    </ul>
                </div>
            {/if}
            {#if resume.awards.length}
                <div data-path="/home/tyler/about/awards.txt">
                    <h3>Awards</h3>
                    <ul>
                        {#each resume.awards as entry (entry.title)}
                            <li><b>{entry.title}</b><span>{entry.detail}</span></li>
                        {/each}
                    </ul>
                </div>
            {/if}
        </div>
    </section>
{/if}
