<!-- The sticky bar: where you are, the jumps to each section, and the ways in and out. -->
<script lang="ts">
    import { resolve } from '$app/paths';
    import { getBrowser } from '#lib/core/runtime/browser-context';
    import { external } from '#lib/kit/link';
    import type { Resume } from '#lib/content/resume';

    let {
        user,
        sections,
        primary,
        hackIn
    }: {
        /** `tyler`, for the shell prompt. */
        user: string;
        sections: readonly { id: string; title: string }[];
        primary: Resume['contact'][number] | undefined;
        /** Straight into the live system, without being asked again which version. */
        hackIn: (event: MouseEvent) => void;
    } = $props();
    const browserService = getBrowser();
</script>

<nav>
    <a class="host" href="#top">{user}@dossier<i>:~$</i></a>
    <div class="jumps">
        {#each sections as { id, title } (id)}
            <a href="#{id}">./{title}</a>
        {/each}
    </div>
    <div class="actions">
        <!-- the way into the live system: a plain link, so it works without JavaScript too -->
        <a class="hack" href={resolve('/')} onclick={hackIn}>▸ hack in</a>
        <button type="button" onclick={browserService.print}>print/pdf</button>
        {#if primary}
            <a class="solid" {...external(primary.href)}>
                {primary.label.toLowerCase()}
            </a>
        {/if}
    </div>
</nav>
