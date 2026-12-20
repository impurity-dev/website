<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import CardWarnings from '#lib/app/screens/chooser/CardWarnings.svelte';

    const { Story } = defineMeta({
        title: 'app/chooser/CardWarnings',
        component: CardWarnings,
        args: { gpu: undefined }
    });
</script>

<Story name="Checking" />
<Story name="Ready" args={{ gpu: { level: 'ok', text: 'WebGPU ready.' } }} />
<Story name="Software only" args={{ gpu: { level: 'warn', text: 'Software only, slow.' } }} />
<Story name="No WebGPU" args={{ gpu: { level: 'bad', text: 'No WebGPU: no 3D.' } }} />
