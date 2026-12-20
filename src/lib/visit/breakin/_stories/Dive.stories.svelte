<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import Dive from '#lib/visit/breakin/ui/Dive.svelte';

    const { Story } = defineMeta({
        title: 'visit/breakin/Dive',
        component: Dive,
        args: {
            from: { x: 600, y: 300, width: 400, height: 260 },
            onwarp: () => {},
            ondone: () => {}
        }
    });
</script>

<Story name="From the monitor" />
<Story name="From nowhere" args={{ from: undefined }} />
