<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import IdentityScan from '#lib/kit/identity/ui/IdentityScan.svelte';

    const { Story } = defineMeta({
        title: 'kit/IdentityScan',
        component: IdentityScan,
        args: { request: { alias: 'ghost_017', known: false }, framed: true, hold: false }
    });
</script>

<script lang="ts">
    import { provideStoryScope } from '#lib/_storybook/story-scope';
    provideStoryScope();
</script>

<Story name="New alias" asChild>
    <div class="relative h-screen w-full">
        <IdentityScan request={{ alias: 'ghost_017', known: false }} framed />
    </div>
</Story>
<Story name="Known, verified again" asChild>
    <div class="relative h-screen w-full">
        <IdentityScan request={{ alias: 'ghost_017', known: true }} framed />
    </div>
</Story>
<Story name="Held on the capture" asChild>
    <div class="relative h-screen w-full">
        <IdentityScan request={{ alias: 'ghost_017', known: false }} framed hold />
    </div>
</Story>
