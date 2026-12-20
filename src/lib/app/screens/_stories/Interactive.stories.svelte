<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import Interactive from '#lib/app/screens/Interactive.svelte';

    const { Story } = defineMeta({
        title: 'app/Interactive',
        component: Interactive,
        args: { terminalHidden: false }
    });
</script>

<script lang="ts">
    import { provideStoryScope } from '#lib/_storybook/story-scope';
    provideStoryScope();
</script>

{#snippet viewport()}
    <div class="grid h-full place-items-center bg-hacker-panel text-hacker-text-dim">the world</div>
{/snippet}
{#snippet terminal()}
    <div class="bg-hacker-bg p-3 font-mono text-hacker-primary">tyler@city:~$</div>
{/snippet}

<Story name="Docked" args={{ viewport, terminal }} />
<Story name="Terminal hidden" args={{ viewport, terminal, terminalHidden: true }} />
