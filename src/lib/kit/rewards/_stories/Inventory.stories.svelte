<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import Inventory from '#lib/kit/rewards/ui/Inventory.svelte';

    const { Story } = defineMeta({
        title: 'kit/Inventory',
        component: Inventory,
        args: { location: '/home/tyler', onrun: () => {} }
    });
</script>

<script lang="ts">
    import { provideStoryScope } from '#lib/_storybook/story-scope';
    provideStoryScope();
</script>

<Story name="At home" />
<Story name="In a ward" args={{ location: '/home/tyler/experience' }} />
