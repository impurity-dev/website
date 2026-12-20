<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import Pocket from '#lib/visit/arcade/ui/Pocket.svelte';

    const { Story } = defineMeta({
        title: 'visit/arcade/Pocket',
        component: Pocket,
        args: { tickets: 0, learned: 0, of: 4, carried: [] }
    });
</script>

<Story name="Empty" />
<Story name="Two lessons" args={{ tickets: 2, learned: 2, carried: ['espresso', 'noodles'] }} />
<Story name="All lessons" args={{ tickets: 4, learned: 4, carried: ['espresso', 'noodles'] }} />
