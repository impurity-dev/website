<!-- The way to reach, and the way into the live system. -->
<script lang="ts">
    import { resolve } from '$app/paths';
    import { external } from '#lib/kit/link';
    import type { Resume } from '#lib/content/resume';

    let {
        resume,
        hackIn
    }: {
        resume: Resume;
        /** Straight into the live system, without being asked again which version. */
        hackIn: (event: MouseEvent) => void;
    } = $props();
</script>

<footer data-path="/home/tyler/contact">
    <p class="cmd">./contact --now</p>
    <div class="calls">
        {#each resume.contact as contact (contact.label)}
            {#if contact.href}
                <a class="solid" {...external(contact.href)}>
                    {contact.value} ↗
                </a>
            {:else}
                <span>{contact.label}: {contact.value}</span>
            {/if}
        {/each}
    </div>
    <p class="printed">
        {#each resume.contact as contact (contact.label)}
            <span>{contact.value}</span>
        {/each}
    </p>
    <p class="other">
        # want to see it for yourself?
        <a href={resolve('/')} onclick={hackIn}>ssh into the live system →</a>
    </p>
</footer>
