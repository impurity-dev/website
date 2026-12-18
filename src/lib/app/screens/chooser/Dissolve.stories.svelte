<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import Dissolve from './Dissolve.svelte';

    const { Story } = defineMeta({
        title: 'app/chooser/Dissolve',
        component: Dissolve,
        args: { plan: undefined }
    });
</script>

<Story name="No plan: draws nothing" />
